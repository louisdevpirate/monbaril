import "server-only";
import { z } from "zod";
import type Stripe from "stripe";
import { FINITION_INFO } from "@/lib/offre/produit";
import { OFFRE_LABEL, QUANTITE_MAX_BOUTIQUE, chiffrerBoutique, formatEuros } from "@/lib/offre/tarif";
import { REMISE, verifierEligibilite, type ModeRemise } from "@/lib/offre/territoire";
import { configurationSchema, controler, libelleConfiguration, type Configuration } from "@/lib/offre/configuration";
import { q, transaction, un, type Tx } from "./db";
import { ErreurMetier } from "./http";
import { baseUrl, lienAtelier, lienSuivi, sha256 } from "./jetons";
import { emailAtelier, mettreEnFile } from "./emails";
import { ETAT_LABEL, modifiable, transitionPermise, type Acteur, type Etat } from "./etats";
import { COLONNES_CONFIG, type ConfigurationRow } from "./configurations";
import { exigerVenteOuverte, stripe } from "./stripe";
import { signaler } from "./incidents";

export interface Commande {
  id: string;
  numero: string;
  type: "boutique" | "entreprise";
  etat: Etat;
  email: string;
  nom: string;
  telephone: string | null;
  entreprise: string | null;
  mode_remise: ModeRemise;
  code_postal: string;
  commune: string;
  adresse: string | null;
  total_articles: number;
  frais: number;
  total: number;
  empreinte_demande: string;
  stripe_session_id: string | null;
  stripe_session_url: string | null;
  stripe_paiement_id: string | null;
  tentatives_paiement: number;
  montant_rembourse: number;
  facture_numero: string | null;
  bat_envoye_le: Date | null;
  bat_approuve_le: Date | null;
  paye_le: Date | null;
  remise_le: Date | null;
  avis_demande_le: Date | null;
  couts_reels: Record<string, number> | null;
  note_interne: string | null;
  cree_le: Date;
  maj_le: Date;
}

export interface Ligne {
  id: string;
  commande_id: string;
  configuration_id: string;
  offre: "monochrome" | "signature" | "custom";
  libelle: string;
  quantite: number;
  prix_unitaire: number;
}

export interface Evenement {
  id: string;
  type: string;
  etat_de: Etat | null;
  etat_vers: Etat | null;
  acteur: string;
  details: Record<string, unknown>;
  le: Date;
}

export const lireCommande = (id: string) => un<Commande>(`select * from commerce.commandes where id=$1`, [id]);
export const lireLignes = (id: string) =>
  q<Ligne & { donnees: Configuration; avertissements: { message: string }[] }>(
    `select l.*, c.donnees, c.avertissements from commerce.lignes l
     join commerce.configurations c on c.id = l.configuration_id where l.commande_id=$1 order by l.id`,
    [id]
  );
export const lireEvenements = (id: string) =>
  q<Evenement>(`select * from commerce.evenements where commande_id=$1 order by id`, [id]);

export const verrouiller = async (tx: Tx, id: string): Promise<Commande> => {
  const r = await tx.query<Commande>(`select * from commerce.commandes where id=$1 for update`, [id]);
  if (!r.rows[0]) throw new ErreurMetier(404, "Commande introuvable.");
  return r.rows[0];
};

export const consigner = (
  tx: Tx,
  commandeId: string,
  type: string,
  acteur: string,
  details: Record<string, unknown> = {},
  de: Etat | null = null,
  vers: Etat | null = null
) =>
  tx.query(
    `insert into commerce.evenements (commande_id, type, etat_de, etat_vers, acteur, details) values ($1,$2,$3,$4,$5,$6)`,
    [commandeId, type, de, vers, acteur, JSON.stringify(details)]
  );

const numeroter = async (tx: Tx, prefixe: string, sequence: string) => {
  const r = await tx.query<{ n: string }>(`select nextval('commerce.${sequence}') n`);
  return `${prefixe}-${new Date().getFullYear()}-${String(r.rows[0].n).padStart(4, "0")}`;
};
export const numeroDevis = (tx: Tx) => numeroter(tx, "DEV", "seq_devis");
export const numeroTicket = (tx: Tx) => numeroter(tx, "SAV", "seq_ticket");

// ── Transitions ─────────────────────────────────────────────────────────────

/** Prénom d'usage dans les e-mails ; ne jamais inventer de civilité. */
const prenom = (nom: string) => nom.trim().split(/\s+/)[0] || "";

async function notifierEtat(tx: Tx, c: Commande, vers: Etat, details: Record<string, unknown>, evt: string) {
  const base = {
    destinataire: c.email,
    commandeId: c.id,
    lien: { libelle: "Suivre ma commande", url: lienSuivi(c.id) },
  };
  const bonjour = `Bonjour ${prenom(c.nom)},`;
  const commentaire = typeof details.message === "string" && details.message ? [details.message] : [];
  switch (vers) {
    case "informations_manquantes":
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:infos:${evt}`,
        sujet: `${c.numero} — il nous manque une information`,
        titre: "Il nous manque une information",
        paragraphes: [
          bonjour,
          "Avant de fabriquer votre baril, nous avons besoin d'une précision de votre part.",
          ...commentaire,
          "Répondez depuis la page de suivi : la fabrication reprendra ensuite.",
        ],
      });
    case "en_fabrication":
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:fabrication:${evt}`,
        sujet: `${c.numero} — votre baril entre en fabrication`,
        titre: "Votre baril entre en fabrication",
        paragraphes: [
          bonjour,
          "La fabrication de votre commande a commencé. À partir de maintenant, sa configuration ne peut plus être modifiée en ligne.",
          "Nous vous écrirons dès qu'elle aura passé le contrôle qualité.",
        ],
      });
    case "prete_remise":
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:prete:${evt}`,
        sujet: `${c.numero} — votre baril est prêt`,
        titre: "Votre baril est prêt",
        paragraphes: [
          bonjour,
          "Votre commande est terminée et contrôlée.",
          c.mode_remise === "retrait"
            ? `Retrait : ${REMISE.retrait.lieu}. Répondez à cet e-mail avec deux créneaux qui vous conviennent, nous vous confirmerons le rendez-vous. Le baril pèse environ 20 kg et mesure 59 × 91 cm : prévoyez un véhicule adapté.`
            : "Répondez à cet e-mail avec deux créneaux qui vous conviennent, nous conviendrons ensemble de la livraison.",
        ],
      });
    case "remise":
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:remise`,
        sujet: `${c.numero} — bienvenue à votre baril`,
        titre: "Votre baril est chez vous",
        paragraphes: [
          bonjour,
          "Votre commande vous a été remise. Pour l'entretien, un chiffon doux légèrement humide suffit ; évitez abrasifs, solvants et éponges grattantes.",
          "Un souci ? Ouvrez une demande depuis la page de suivi, nous nous en occupons.",
        ],
      });
    case "cloturee":
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:cloture`,
        sujet: `${c.numero} — commande clôturée`,
        titre: "Commande clôturée",
        paragraphes: [
          bonjour,
          "Votre commande est clôturée. Vos garanties légales restent bien sûr acquises et votre facture reste disponible sur la page de suivi.",
        ],
      });
    case "annulee":
      if (!c.paye_le) return;
      return mettreEnFile(tx, {
        ...base,
        cle: `${c.id}:annulee`,
        sujet: `${c.numero} — commande annulée`,
        titre: "Votre commande est annulée",
        paragraphes: [
          bonjour,
          ...commentaire,
          c.montant_rembourse > 0
            ? `Le remboursement de ${formatEuros(c.montant_rembourse)} a été émis. Il apparaît sur votre compte selon les délais de votre banque.`
            : "Nous vous recontactons pour la suite à donner.",
        ],
      });
    default:
      return;
  }
}

/**
 * Seule porte d'entrée pour changer l'état d'une commande : verrou, contrôle de
 * la transition, journal et e-mail dans la même transaction.
 */
export async function transiter(
  tx: Tx,
  c: Commande,
  vers: Etat,
  acteur: Acteur,
  details: Record<string, unknown> = {},
  champs: Partial<Record<"paye_le" | "remise_le" | "bat_envoye_le" | "bat_approuve_le", Date>> = {}
): Promise<Commande> {
  if (!transitionPermise(c.etat, vers, acteur)) {
    throw new ErreurMetier(
      409,
      `Passage impossible de « ${ETAT_LABEL[c.etat]} » à « ${ETAT_LABEL[vers]} ».`,
      { code: "transition", etat: c.etat }
    );
  }
  const cols = Object.keys(champs) as (keyof typeof champs)[];
  const r = await tx.query<Commande>(
    `update commerce.commandes set etat=$2, maj_le=now()${cols.map((k, i) => `, ${k}=$${i + 3}`).join("")} where id=$1 returning *`,
    [c.id, vers, ...cols.map((k) => champs[k])]
  );
  await consigner(tx, c.id, "etat", acteur, details, c.etat, vers);
  const maj = r.rows[0];
  const evt = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1`, [c.id])).rows[0].n;
  await notifierEtat(tx, maj, vers, details, evt);
  return maj;
}

// ── Création ────────────────────────────────────────────────────────────────

const propre = (max: number) =>
  z.string().trim().max(max).transform((s) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim());

export const demandeSchema = z.object({
  cleIdempotence: z.string().uuid(),
  lignes: z
    .array(z.object({ configurationId: z.string().uuid(), quantite: z.number().int().min(1).max(QUANTITE_MAX_BOUTIQUE) }))
    .min(1)
    .max(QUANTITE_MAX_BOUTIQUE),
  client: z.object({
    nom: propre(100).refine((s) => s.length >= 2, "Nom requis"),
    email: z.string().trim().toLowerCase().email().max(254),
    telephone: propre(30).refine((s) => /^[+0-9 ().-]{8,30}$/.test(s), "Téléphone requis"),
  }),
  remise: z.object({
    mode: z.enum(["retrait", "livraison"]),
    codePostal: z.string().trim().regex(/^\d{5}$/, "Code postal invalide"),
    commune: propre(80).refine((s) => s.length >= 2, "Commune requise"),
    adresse: propre(200).optional().nullable(),
  }),
  consentements: z.object({
    cgv: z.literal(true, { message: "Acceptez les conditions de vente." }),
    configuration: z.literal(true, { message: "Validez le récapitulatif de votre configuration." }),
    /** Requis dès qu'un baril Custom est commandé. */
    personnalise: z.boolean().default(false),
  }),
});
export type Demande = z.infer<typeof demandeSchema>;

export async function creerCommande(brut: unknown): Promise<{ commande: Commande; url: string }> {
  exigerVenteOuverte();
  const a = demandeSchema.safeParse(brut);
  if (!a.success) {
    throw new ErreurMetier(422, a.error.issues[0].message, {
      champs: a.error.issues.map((i) => ({ champ: i.path.join("."), message: i.message })),
    });
  }
  const d = a.data;

  const elig = verifierEligibilite(d.remise.mode, d.remise.codePostal, d.remise.commune);
  if (!elig.eligible) throw new ErreurMetier(422, elig.motif, { code: "hors_zone" });
  if (d.remise.mode === "livraison" && !d.remise.adresse) {
    throw new ErreurMetier(422, "Indiquez l'adresse de livraison.", { code: "adresse" });
  }

  const empreinte = sha256(JSON.stringify({ l: d.lignes, c: d.client, r: d.remise }));
  const commande = await transaction(async (tx) => {
    const ex = await tx.query<Commande>(`select * from commerce.commandes where cle_idempotence=$1 for update`, [d.cleIdempotence]);
    if (ex.rows[0]) {
      if (ex.rows[0].empreinte_demande !== empreinte) {
        throw new ErreurMetier(409, "Cette commande a changé : rechargez la page.", { code: "idempotence" });
      }
      return ex.rows[0];
    }

    const ids = [...new Set(d.lignes.map((l) => l.configurationId))];
    const configs = (
      await tx.query<ConfigurationRow>(`select ${COLONNES_CONFIG} from commerce.configurations where id = any($1::uuid[])`, [ids])
    ).rows;
    const total_unites = d.lignes.reduce((s, l) => s + l.quantite, 0);
    if (total_unites > QUANTITE_MAX_BOUTIQUE) {
      throw new ErreurMetier(422, "À partir de 5 barils, demandez un devis Entreprise : le tarif est dégressif.", { code: "volume" });
    }

    let totalArticles = 0;
    const lignes: { cfg: ConfigurationRow; quantite: number }[] = [];
    for (const l of d.lignes) {
      const cfg = configs.find((c) => c.id === l.configurationId);
      if (!cfg) throw new ErreurMetier(422, "Une configuration de votre panier n'existe plus. Recomposez-la.", { code: "configuration" });
      // Le prix est recalculé au moment de vendre : une configuration ancienne
      // ne fige pas un tarif périmé, et le navigateur n'a jamais la main.
      await revaliderConfiguration(tx, cfg);
      totalArticles += chiffrerBoutique(cfg.offre, l.quantite);
      lignes.push({ cfg, quantite: l.quantite });
    }
    if (lignes.some((l) => l.cfg.offre === "custom") && !d.consentements.personnalise) {
      throw new ErreurMetier(422, "Confirmez avoir lu les conditions propres aux produits personnalisés.", { code: "personnalise" });
    }

    const numero = await numeroter(tx, "MB", "seq_commande");
    const r = await tx.query<Commande>(
      `insert into commerce.commandes (numero, cle_idempotence, empreinte_demande, email, nom, telephone, mode_remise,
         code_postal, commune, adresse, total_articles, frais, total, consentements)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`,
      [
        numero, d.cleIdempotence, empreinte, d.client.email, d.client.nom, d.client.telephone, d.remise.mode,
        d.remise.codePostal, d.remise.commune, d.remise.adresse ?? null, totalArticles, elig.frais,
        totalArticles + elig.frais, JSON.stringify({ ...d.consentements, le: new Date().toISOString() }),
      ]
    );
    const c = r.rows[0];
    for (const l of lignes) {
      await tx.query(
        `insert into commerce.lignes (commande_id, configuration_id, offre, libelle, quantite, prix_unitaire) values ($1,$2,$3,$4,$5,$6)`,
        [c.id, l.cfg.id, l.cfg.offre, l.cfg.libelle, l.quantite, chiffrerBoutique(l.cfg.offre, 1)]
      );
    }
    await consigner(tx, c.id, "creation", "client", { total: c.total }, null, "attente_paiement");
    return c;
  });

  const url = await ouvrirPaiement(commande.id);
  return { commande, url };
}

async function revaliderConfiguration(tx: Tx, cfg: ConfigurationRow) {
  const c = configurationSchema.parse(cfg.donnees);
  const f = c.visuels.length
    ? (
        await tx.query<{ id: string; largeur_px: number; hauteur_px: number }>(
          `select id, largeur_px, hauteur_px from commerce.fichiers where id = any($1::uuid[])`,
          [c.visuels.map((v) => v.fichierId)]
        )
      ).rows
    : [];
  const v = controler(c, f.map((x) => ({ id: x.id, largeurPx: x.largeur_px, hauteurPx: x.hauteur_px })));
  if (v.erreurs.length) throw new ErreurMetier(422, `${cfg.libelle} : ${v.erreurs[0].message}`, { code: "configuration", erreurs: v.erreurs });
}

// ── Paiement ────────────────────────────────────────────────────────────────

const DUREE_SESSION_MIN = 60;

/**
 * Renvoie l'adresse de paiement d'une commande, en réutilisant la session
 * ouverte. Le verrou de ligne empêche deux onglets d'en créer deux.
 */
export async function ouvrirPaiement(commandeId: string): Promise<string> {
  exigerVenteOuverte();
  return transaction(async (tx) => {
    const c = await verrouiller(tx, commandeId);
    if (c.etat !== "attente_paiement") {
      throw new ErreurMetier(409, "Cette commande n'attend plus de paiement.", { code: "deja_traitee", suivi: lienSuivi(c.id) });
    }
    if (c.stripe_session_id) {
      const s = await stripe().checkout.sessions.retrieve(c.stripe_session_id);
      if (s.status === "open" && s.url) return s.url;
      if (s.status === "complete") {
        throw new ErreurMetier(409, "Votre paiement est en cours de confirmation.", { code: "deja_traitee", suivi: lienSuivi(c.id) });
      }
    }
    const lignes = (
      await tx.query<Ligne>(`select * from commerce.lignes where commande_id=$1 order by id`, [c.id])
    ).rows;
    const essai = c.tentatives_paiement + 1;
    const meta = { commande_id: c.id, numero: c.numero };
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        payment_method_types: ["card"],
        locale: "fr",
        client_reference_id: c.id,
        customer_email: c.email,
        metadata: meta,
        payment_intent_data: { metadata: meta, statement_descriptor_suffix: "MONBARIL", description: `MonBaril ${c.numero}` },
        line_items: [
          ...lignes.map((l) => ({
            quantity: l.quantite,
            price_data: {
              currency: "eur",
              unit_amount: l.prix_unitaire,
              product_data: { name: `Baril ${OFFRE_LABEL[l.offre]}`, description: l.libelle.slice(0, 250) },
            },
          })),
          ...(c.frais > 0
            ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: c.frais, product_data: { name: "Livraison locale" } } }]
            : []),
        ],
        success_url: `${baseUrl()}/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: lienSuivi(c.id),
        expires_at: Math.floor(Date.now() / 1000) + DUREE_SESSION_MIN * 60,
      },
      { idempotencyKey: `mb-${c.id}-${essai}` }
    );
    await tx.query(
      `update commerce.commandes set stripe_session_id=$2, stripe_session_url=$3, tentatives_paiement=$4, maj_le=now() where id=$1`,
      [c.id, session.id, session.url, essai]
    );
    await consigner(tx, c.id, "paiement_ouvert", "systeme", { essai });
    if (!session.url) throw new ErreurMetier(502, "Le paiement n'a pas pu s'ouvrir. Réessayez.");
    return session.url;
  });
}

/**
 * Paiement confirmé par Stripe. Appelée par le webhook, par la page de succès
 * et par la réconciliation : la première arrivée fait le travail, les autres
 * ne changent rien.
 */
export async function confirmerPaiement(tx: Tx, session: Stripe.Checkout.Session): Promise<"confirme" | "deja" | "attente" | "incident" | "inconnue"> {
  if (session.payment_status !== "paid") return "attente";
  const r = await tx.query<Commande>(
    `select * from commerce.commandes where stripe_session_id=$1 or id::text=$2 order by (stripe_session_id=$1) desc nulls last limit 1 for update`,
    [session.id, session.metadata?.commande_id ?? ""]
  );
  const c = r.rows[0];
  if (!c) {
    await signaler(tx, {
      cle: `orphelin:${session.id}`,
      gravite: "critique",
      titre: "Paiement reçu sans commande correspondante",
      details: { session: session.id, montant: session.amount_total ?? "?" },
    });
    return "inconnue";
  }
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
  if (c.paye_le) {
    if (pi && c.stripe_paiement_id && pi !== c.stripe_paiement_id) {
      await signaler(tx, {
        cle: `double:${session.id}`,
        gravite: "critique",
        titre: `${c.numero} payée deux fois`,
        details: { premier: c.stripe_paiement_id, second: pi },
        commandeId: c.id,
      });
    }
    return "deja";
  }

  const anomalie =
    session.amount_total !== c.total
      ? `montant ${session.amount_total} reçu pour ${c.total} attendu`
      : session.currency !== "eur"
        ? `devise ${session.currency}`
        : c.etat !== "attente_paiement"
          ? `commande déjà « ${ETAT_LABEL[c.etat]} »`
          : null;
  await tx.query(`update commerce.commandes set stripe_paiement_id=$2 where id=$1`, [c.id, pi]);
  if (anomalie) {
    await signaler(tx, {
      cle: `paiement:${session.id}`,
      gravite: "critique",
      titre: `${c.numero} : paiement à vérifier`,
      details: { anomalie, session: session.id },
      commandeId: c.id,
    });
    if (transitionPermise(c.etat, "incident", "stripe")) {
      await transiter(tx, c, "incident", "stripe", { anomalie }, { paye_le: new Date() });
    } else {
      await tx.query(`update commerce.commandes set paye_le=now() where id=$1`, [c.id]);
      await consigner(tx, c.id, "paiement_anormal", "stripe", { anomalie });
    }
    return "incident";
  }

  const n = (await tx.query<{ n: string }>(`select nextval('commerce.seq_facture') n`)).rows[0].n;
  await tx.query(`update commerce.commandes set facture_numero=$2 where id=$1`, [
    c.id,
    `F-${new Date().getFullYear()}-${String(n).padStart(4, "0")}`,
  ]);
  let maj = await transiter(tx, c, "payee", "stripe", { paiement: pi }, { paye_le: new Date() });
  await apresPaiement(tx, maj);
  maj = await verrouiller(tx, c.id);
  return "confirme";
}

/** Oriente une commande payée : fabrication directe, ou validation graphique. */
async function apresPaiement(tx: Tx, c: Commande) {
  const lignes = (
    await tx.query<Ligne & { avertissements: { message: string }[] }>(
      `select l.*, k.avertissements from commerce.lignes l join commerce.configurations k on k.id=l.configuration_id where l.commande_id=$1 order by l.id`,
      [c.id]
    )
  ).rows;
  const doute = lignes.some((l) => l.avertissements.length > 0);
  const detail: [string, string][] = lignes.map((l) => [
    `Baril ${OFFRE_LABEL[l.offre]} × ${l.quantite}`,
    `${l.libelle} — ${formatEuros(l.prix_unitaire * l.quantite)}`,
  ]);
  await mettreEnFile(tx, {
    cle: `${c.id}:confirmation`,
    destinataire: c.email,
    sujet: `${c.numero} — commande et paiement confirmés`,
    titre: "Merci, votre commande est confirmée",
    paragraphes: [
      `Bonjour ${prenom(c.nom)},`,
      `Votre paiement de ${formatEuros(c.total)} est bien reçu.`,
      doute
        ? "Un de vos visuels mérite une vérification : nous vous soumettrons un bon à tirer avant toute fabrication."
        : "Votre dossier est transmis à la fabrication. Vous pouvez encore ajuster la teinte ou la finition tant qu'elle n'a pas commencé.",
    ],
    liste: [
      ...detail,
      ["Remise", c.mode_remise === "retrait" ? `Retrait gratuit, ${REMISE.retrait.lieu}. ${REMISE.retrait.consigne}` : `Livraison locale, ${formatEuros(c.frais)}`],
      ["Total payé", `${formatEuros(c.total)} — TVA non applicable, art. 293 B du CGI`],
    ],
    lien: { libelle: "Suivre ma commande", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
  await mettreEnFile(tx, {
    cle: `${c.id}:atelier`,
    destinataire: emailAtelier(),
    sujet: `[Fabrication] ${c.numero} — ${lignes.reduce((s, l) => s + l.quantite, 0)} baril(s)`,
    titre: doute ? "Nouvelle commande, visuel à vérifier" : "Nouvelle commande à fabriquer",
    paragraphes: [
      doute
        ? "Contrôlez les visuels et envoyez le bon à tirer au client depuis le dossier."
        : "Le dossier complet est en ligne. Déclarez le début de fabrication quand elle commence réellement.",
    ],
    liste: detail,
    lien: { libelle: "Ouvrir le dossier de fabrication", url: lienAtelier(c.id) },
    commandeId: c.id,
  });
  await transiter(tx, c, doute ? "attente_validation_graphique" : "prete_fabrication", "systeme", {
    motif: doute ? "visuel à vérifier" : "configuration conforme",
  });
}

export async function paiementEchoue(tx: Tx, commandeId: string, motif: string) {
  const r = await tx.query<Commande>(`select * from commerce.commandes where id::text=$1 for update`, [commandeId]);
  const c = r.rows[0];
  if (!c || c.etat !== "attente_paiement") return;
  await consigner(tx, c.id, "paiement_echoue", "stripe", { motif });
  await mettreEnFile(tx, {
    cle: `${c.id}:echec:${c.tentatives_paiement}`,
    destinataire: c.email,
    sujet: `${c.numero} — votre paiement n'a pas abouti`,
    titre: "Votre paiement n'a pas abouti",
    paragraphes: [
      `Bonjour ${prenom(c.nom)},`,
      "Votre banque n'a pas validé le paiement et rien n'a été débité. Votre configuration est conservée.",
      "Vous pouvez réessayer avec la même carte ou une autre.",
    ],
    lien: { libelle: "Reprendre le paiement", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}

export async function sessionExpiree(tx: Tx, session: Stripe.Checkout.Session) {
  const r = await tx.query<Commande>(`select * from commerce.commandes where stripe_session_id=$1 for update`, [session.id]);
  const c = r.rows[0];
  // Une session remplacée par une plus récente n'annule rien.
  if (!c || c.etat !== "attente_paiement") return;
  await consigner(tx, c.id, "session_expiree", "stripe");
  await mettreEnFile(tx, {
    cle: `${c.id}:abandon`,
    destinataire: c.email,
    sujet: `${c.numero} — votre baril vous attend`,
    titre: "Votre configuration est conservée",
    paragraphes: [
      `Bonjour ${prenom(c.nom)},`,
      "Votre commande n'a pas été payée : rien n'a été débité. Vous pouvez la reprendre là où vous l'avez laissée, pendant sept jours. Ce message est le seul que nous vous enverrons à ce sujet.",
    ],
    lien: { libelle: "Reprendre ma commande", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}

export async function remboursementRecu(tx: Tx, paiementId: string, total: number, complet: boolean) {
  const r = await tx.query<Commande>(`select * from commerce.commandes where stripe_paiement_id=$1 for update`, [paiementId]);
  const c = r.rows[0];
  if (!c) return;
  if (total <= c.montant_rembourse) return;
  await tx.query(`update commerce.commandes set montant_rembourse=$2, maj_le=now() where id=$1`, [c.id, total]);
  c.montant_rembourse = total;
  await consigner(tx, c.id, "remboursement", "stripe", { total, complet });
  if (complet && transitionPermise(c.etat, "annulee", "stripe")) await transiter(tx, c, "annulee", "stripe", {});
  else {
    await mettreEnFile(tx, {
      cle: `${c.id}:rembourse:${total}`,
      destinataire: c.email,
      sujet: `${c.numero} — remboursement émis`,
      titre: "Remboursement émis",
      paragraphes: [`Bonjour ${prenom(c.nom)},`, `Un remboursement cumulé de ${formatEuros(total)} a été émis sur votre moyen de paiement.`],
      lien: { libelle: "Voir ma commande", url: lienSuivi(c.id) },
      commandeId: c.id,
    });
  }
}

// ── Actions du client ───────────────────────────────────────────────────────

/**
 * Changement de teinte ou de finition, même prix, tant que la fabrication n'a
 * pas commencé. Une nouvelle configuration est créée : l'ancienne reste en
 * base, et le journal garde les deux.
 */
export async function modifierLigne(
  commandeId: string,
  ligneId: string,
  choix: { ral: string; finition: Configuration["finition"] },
  acteur: "client" | "gestion"
) {
  return transaction(async (tx) => {
    const c = await verrouiller(tx, commandeId);
    if (!modifiable(c.etat)) {
      throw new ErreurMetier(
        409,
        c.etat === "attente_paiement"
          ? "Cette commande n'est pas encore payée : recomposez-la depuis le configurateur."
          : "La fabrication a commencé : la configuration ne peut plus être modifiée automatiquement. Ouvrez une demande, nous étudierons ce qui reste possible.",
        { code: "trop_tard", etat: c.etat }
      );
    }
    const l = (
      await tx.query<Ligne & { donnees: Configuration }>(
        `select l.*, k.donnees from commerce.lignes l join commerce.configurations k on k.id=l.configuration_id where l.id::text=$1 and l.commande_id=$2 for update of l`,
        [ligneId, commandeId]
      )
    ).rows[0];
    if (!l) throw new ErreurMetier(404, "Article introuvable.");
    if (l.offre === "signature") throw new ErreurMetier(409, "La teinte d'un modèle Signature fait partie de la création : contactez-nous.", { code: "signature" });
    const nouvelle = configurationSchema.parse({ ...l.donnees, ral: choix.ral, finition: choix.finition });
    if (nouvelle.ral === l.donnees.ral && nouvelle.finition === l.donnees.finition) return { c, inchange: true };
    const f = nouvelle.visuels.length
      ? (
          await tx.query<{ id: string; largeur_px: number; hauteur_px: number }>(
            `select id, largeur_px, hauteur_px from commerce.fichiers where id = any($1::uuid[])`,
            [nouvelle.visuels.map((v) => v.fichierId)]
          )
        ).rows
      : [];
    const verdict = controler(nouvelle, f.map((x) => ({ id: x.id, largeurPx: x.largeur_px, hauteurPx: x.hauteur_px })));
    if (verdict.erreurs.length) throw new ErreurMetier(422, verdict.erreurs[0].message, { erreurs: verdict.erreurs });
    const libelle = libelleConfiguration(nouvelle);
    // L'aperçu de l'ancienne teinte n'est plus fidèle : il n'est pas repris.
    const k = (
      await tx.query<{ id: string }>(
        `insert into commerce.configurations (version, offre, donnees, empreinte, prix_unitaire, libelle, avertissements)
         values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [nouvelle.version, nouvelle.offre, JSON.stringify(nouvelle), sha256(JSON.stringify(nouvelle)), l.prix_unitaire, libelle, JSON.stringify(verdict.avertissements)]
      )
    ).rows[0];
    await tx.query(`update commerce.lignes set configuration_id=$2, libelle=$3 where id=$1`, [l.id, k.id, libelle]);
    await tx.query(`update commerce.commandes set maj_le=now() where id=$1`, [c.id]);
    await consigner(tx, c.id, "modification", acteur, {
      ligne: l.id, avant: l.libelle, apres: libelle, configurationAvant: l.configuration_id, configurationApres: k.id,
    });
    const avant = `${l.donnees.ral} ${FINITION_INFO[l.donnees.finition].label}`;
    await mettreEnFile(tx, {
      cle: `${c.id}:modif:${k.id}`,
      destinataire: c.email,
      sujet: `${c.numero} — modification enregistrée`,
      titre: "Votre modification est enregistrée",
      paragraphes: [`Bonjour ${prenom(c.nom)},`, "La fabrication n'avait pas commencé : votre dossier est à jour, sans supplément."],
      liste: [["Avant", l.libelle], ["Désormais", libelle]],
      lien: { libelle: "Vérifier ma commande", url: lienSuivi(c.id) },
      commandeId: c.id,
    });
    await mettreEnFile(tx, {
      cle: `${c.id}:modif-atelier:${k.id}`,
      destinataire: emailAtelier(),
      sujet: `[Fabrication] ${c.numero} — dossier modifié`,
      titre: "Dossier modifié par le client",
      paragraphes: ["Le dossier en ligne fait foi. Jetez toute version imprimée auparavant."],
      liste: [["Avant", avant], ["Désormais", libelle]],
      lien: { libelle: "Ouvrir le dossier à jour", url: lienAtelier(c.id) },
      commandeId: c.id,
    });
    return { c, inchange: false };
  });
}

/** Dossier vu par l'atelier : empreinte du contenu, pour ne pas fabriquer une version périmée. */
export async function empreinteDossier(tx: Tx, commandeId: string) {
  const r = await tx.query<{ e: string }>(
    `select string_agg(l.id::text || k.empreinte || l.quantite, '|' order by l.id) e
     from commerce.lignes l join commerce.configurations k on k.id=l.configuration_id where l.commande_id=$1`,
    [commandeId]
  );
  return sha256(r.rows[0]?.e ?? "").slice(0, 12);
}

export async function envoyerBat(tx: Tx, c: Commande, acteur: Acteur, message: string) {
  if (c.etat !== "attente_validation_graphique") throw new ErreurMetier(409, "Cette commande n'attend pas de bon à tirer.");
  await tx.query(`update commerce.commandes set bat_envoye_le=now(), bat_approuve_le=null, maj_le=now() where id=$1`, [c.id]);
  const n = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1 and type='bat_envoye'`, [c.id])).rows[0].n;
  await consigner(tx, c.id, "bat_envoye", acteur, { message });
  await mettreEnFile(tx, {
    cle: `${c.id}:bat:${n}`,
    destinataire: c.email,
    sujet: `${c.numero} — votre bon à tirer à valider`,
    titre: "Votre bon à tirer vous attend",
    paragraphes: [
      `Bonjour ${prenom(c.nom)},`,
      ...(message ? [message] : []),
      "Vérifiez la teinte, la finition, la position et la taille de vos visuels. La fabrication ne commencera qu'après votre accord.",
    ],
    lien: { libelle: "Voir et valider", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}
