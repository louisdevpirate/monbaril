import "server-only";
import { z } from "zod";
import type Stripe from "stripe";
import { FINITION_INFO } from "@/lib/offre/produit";
import { OFFRE_LABEL, QUANTITE_MAX_BOUTIQUE, chiffrerBoutique, chiffrerEntreprise, formatEuros } from "@/lib/offre/tarif";
import { REMISE, verifierEligibilite, type ModeRemise } from "@/lib/offre/territoire";
import { configurationSchema, controler, libelleConfiguration, type Configuration } from "@/lib/offre/configuration";
import { q, transaction, un, type Tx } from "./db";
import { ErreurMetier } from "./http";
import { baseUrl, lienAtelier, lienSuivi, sha256 } from "./jetons";
import { bonjour as saluer, emailAtelier, emailGestion, mettreEnFile } from "./emails";
import { ETAT_LABEL, ETATS_PAYES, modifiable, transitionPermise, type Acteur, type Etat } from "./etats";
import { COLONNES_CONFIG, type ConfigurationRow } from "./configurations";
import { exigerVenteOuverte, paiementReel, stripe } from "./stripe";
import { signaler } from "./incidents";

/** Date de la version des CGV acceptée : à changer avec la page /terms. */
export const VERSION_CGV = "2026-11-30";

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
  montant_encaisse: number | null;
  montant_rembourse: number;
  facture_numero: string | null;
  retractation_le: Date | null;
  paiement_expire: Date | null;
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

const anneeParis = () => new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: "Europe/Paris" }).format(new Date());

/** Suite continue : la ligne du compteur est verrouillée jusqu'à la fin de la transaction. */
async function numeroComptable(tx: Tx, prefixe: "F" | "AV") {
  const cle = `${prefixe}-${anneeParis()}`;
  const r = await tx.query<{ n: number }>(
    `insert into commerce.compteurs (cle, n) values ($1, 1) on conflict (cle) do update set n = commerce.compteurs.n + 1 returning n`,
    [cle]
  );
  return `${cle}-${String(r.rows[0].n).padStart(4, "0")}`;
}

export interface FactureDonnees {
  numero: string;
  type: "facture" | "avoir";
  facture?: string;
  commande: string;
  client: string;
  paiement: string | null;
  emiseLe: string;
  lignes: { designation: string; quantite: number; unitaire: number }[];
  total: number;
}

async function emettre(tx: Tx, c: Commande, type: "facture" | "avoir", total: number): Promise<string> {
  const lignes = type === "facture" ? (await tx.query<Ligne>(`select * from commerce.lignes where commande_id=$1 order by id`, [c.id])).rows : [];
  const numero = await numeroComptable(tx, type === "facture" ? "F" : "AV");
  const donnees: FactureDonnees = {
    numero,
    type,
    ...(type === "avoir" ? { facture: c.facture_numero ?? undefined } : {}),
    commande: c.numero,
    client: [c.entreprise, c.nom, [c.adresse, `${c.code_postal} ${c.commune}`].filter(Boolean).join(", "), c.email].filter(Boolean).join(" - "),
    paiement: c.stripe_paiement_id,
    emiseLe: new Date().toISOString(),
    lignes:
      type === "facture"
        ? [
            ...lignes.map((l) => ({ designation: `Baril ${OFFRE_LABEL[l.offre]} - ${l.libelle}`, quantite: l.quantite, unitaire: l.prix_unitaire })),
            ...(c.frais > 0 ? [{ designation: "Livraison locale", quantite: 1, unitaire: c.frais }] : []),
          ]
        : [{ designation: `Avoir sur la facture ${c.facture_numero}`, quantite: 1, unitaire: total }],
    total,
  };
  await tx.query(`insert into commerce.factures (numero, commande_id, type, donnees) values ($1,$2,$3,$4)`, [numero, c.id, type, JSON.stringify(donnees)]);
  return numero;
}

export const lireFactures = (commandeId: string) =>
  q<{ numero: string; type: "facture" | "avoir"; donnees: FactureDonnees }>(`select numero, type, donnees from commerce.factures where commande_id=$1 order by emise_le, numero`, [commandeId]);

const numeroter = async (tx: Tx, prefixe: string, sequence: string) => {
  const r = await tx.query<{ n: string }>(`select nextval('commerce.${sequence}') n`);
  return `${prefixe}-${anneeParis()}-${String(r.rows[0].n).padStart(4, "0")}`;
};
export const numeroDevis = (tx: Tx) => numeroter(tx, "DEV", "seq_devis");
export const numeroTicket = (tx: Tx) => numeroter(tx, "SAV", "seq_ticket");

// ── Transitions ─────────────────────────────────────────────────────────────

async function notifierEtat(tx: Tx, c: Commande, vers: Etat, acteur: Acteur, details: Record<string, unknown>, evt: string) {
  const base = {
    destinataire: c.email,
    commandeId: c.id,
    lien: { libelle: "Suivre ma commande", url: lienSuivi(c.id) },
  };
  const bonjour = saluer(c.nom);
  const commentaire = typeof details.message === "string" && details.message ? [details.message] : [];
  switch (vers) {
    case "informations_manquantes":
      // Le client vient de demander une correction : ne pas la lui réclamer.
      if (acteur === "client") return;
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
  if (ETATS_PAYES.includes(vers) && !c.paye_le && !champs.paye_le) {
    throw new ErreurMetier(409, "Cette commande n'est pas payée.", { code: "impayee" });
  }
  if (ETATS_PAYES.includes(vers) && vers !== "payee" && !c.facture_numero) {
    throw new ErreurMetier(409, "Passez d'abord la commande à « Payée » : la facture et la confirmation en dépendent.", { code: "facture" });
  }
  const FABRICATION: Etat[] = ["prete_fabrication", "en_fabrication", "controle_qualite", "prete_remise", "remise"];
  if (c.type === "entreprise" && FABRICATION.includes(vers) && !c.bat_approuve_le && !champs.bat_approuve_le) {
    throw new ErreurMetier(409, "Une commande Entreprise attend l'accord du client sur son bon à tirer.", { code: "bat" });
  }
  const cols = Object.keys(champs) as (keyof typeof champs)[];
  const r = await tx.query<Commande>(
    `update commerce.commandes set etat=$2, maj_le=now()${cols.map((k, i) => `, ${k}=$${i + 3}`).join("")}${
      // Une nouvelle validation graphique annule tout bon à tirer antérieur.
      vers === "attente_validation_graphique" ? ", bat_envoye_le=null, bat_approuve_le=null" : ""
    } where id=$1 returning *`,
    [c.id, vers, ...cols.map((k) => champs[k])]
  );
  await consigner(tx, c.id, "etat", acteur, details, c.etat, vers);
  const maj = r.rows[0];
  const evt = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1`, [c.id])).rows[0].n;
  await notifierEtat(tx, maj, vers, acteur, details, evt);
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
    /** Adresse du client : figure sur la facture, et sert à la livraison. */
    adresse: propre(200).refine((s) => s.length >= 4, "Adresse requise"),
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

  const empreinte = sha256(JSON.stringify({ l: d.lignes, c: d.client, r: d.remise }));
  const creer = () => transaction(async (tx) => {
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
      throw new ErreurMetier(422, "À partir de 5 barils, la commande passe par une demande : offre Entreprise avec vos visuels, ou écrivez-nous pour un lot de Monochromes.", { code: "volume" });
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
        d.remise.codePostal, d.remise.commune, d.remise.adresse, totalArticles, elig.frais,
        totalArticles + elig.frais, JSON.stringify({ ...d.consentements, versionCgv: VERSION_CGV, le: new Date().toISOString() }),
      ]
    );
    const c = r.rows[0];
    for (const l of lignes) {
      await tx.query(
        `insert into commerce.lignes (commande_id, configuration_id, offre, libelle, quantite, prix_unitaire) values ($1,$2,$3,$4,$5,$6)`,
        [c.id, l.cfg.id, l.cfg.offre, l.cfg.libelle, l.quantite, chiffrerBoutique(l.cfg.offre, 1)]
      );
    }
    await tx.query(
      `update commerce.fichiers set utilise=true where id in (
         select (v->>'fichierId')::uuid from commerce.configurations k, jsonb_array_elements(k.donnees->'visuels') v where k.id = any($1::uuid[]))`,
      [ids]
    );
    await consigner(tx, c.id, "creation", "client", { total: c.total }, null, "attente_paiement");
    return c;
  });

  // Deux requêtes simultanées avec la même clé : la perdante relit la gagnante.
  const commande = await creer().catch((e) => {
    if ((e as { code?: string }).code === "23505") return creer();
    throw e;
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

/**
 * Un devis accepté devient une commande payable en ligne, au prix de son
 * palier. Même circuit ensuite : facture, dossier, suivi, SAV. Le bon à tirer
 * est toujours exigé en Entreprise.
 */
export const conversionSchema = z.object({
  devisId: z.string().uuid(),
  configurationId: z.string().uuid(),
  mode: z.enum(["retrait", "livraison"]).default("retrait"),
  codePostal: z.string().regex(/^\d{5}$/, "Code postal invalide"),
  commune: propre(80).refine((s) => s.length >= 2, "Commune requise"),
  adresse: propre(200).refine((s) => s.length >= 4, "Adresse requise"),
});

export async function convertirDevis(d: z.infer<typeof conversionSchema>, par: string) {
  const elig = verifierEligibilite(d.mode, d.codePostal, d.commune);
  if (!elig.eligible) throw new ErreurMetier(422, elig.motif, { code: "hors_zone" });
  return transaction(async (tx) => {
    const v = (
      await tx.query<{ id: string; numero: string; entreprise: string; nom: string; email: string; telephone: string | null; quantite: number; etat: string; commande_id: string | null }>(
        `select * from commerce.devis where id=$1 for update`,
        [d.devisId]
      )
    ).rows[0];
    if (!v) throw new ErreurMetier(404, "Devis introuvable.");
    if (v.commande_id) {
      const ancienne = (await tx.query<Commande>(`select * from commerce.commandes where id=$1`, [v.commande_id])).rows[0];
      // Une commande expirée sans paiement n'enterre pas une vente.
      if (!ancienne || ancienne.etat !== "annulee" || ancienne.paye_le) throw new ErreurMetier(409, "Ce devis a déjà donné une commande.");
    }
    if (["refuse", "opposition", "clos"].includes(v.etat)) throw new ErreurMetier(409, "Ce devis est clos.");
    const chiffrage = chiffrerEntreprise(v.quantite);
    if (chiffrage.type === "devis") throw new ErreurMetier(409, "À partir de 50 barils, le prix est fixé par le fondateur : facturez cette commande hors ligne.");
    const cfg = (await tx.query<ConfigurationRow>(`select ${COLONNES_CONFIG} from commerce.configurations where id=$1`, [d.configurationId])).rows[0];
    if (!cfg) throw new ErreurMetier(422, "Référence de configuration inconnue.");
    if (cfg.offre === "signature") throw new ErreurMetier(422, "Un modèle Signature ne se vend pas en lot Entreprise sans accord du fondateur.");
    await revaliderConfiguration(tx, cfg);
    const unitaire = chiffrage.type === "prix" ? chiffrage.unitaire : chiffrerBoutique(cfg.offre, 1);
    const articles = unitaire * v.quantite;
    const c = (
      await tx.query<Commande>(
        `insert into commerce.commandes (numero, cle_idempotence, empreinte_demande, type, email, nom, telephone, entreprise, mode_remise,
           code_postal, commune, adresse, total_articles, frais, total, consentements)
         values ($1,gen_random_uuid(),$2,'entreprise',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`,
        [await numeroter(tx, "MB", "seq_commande"), sha256(v.id), v.email, v.nom ?? v.entreprise ?? v.email.split("@")[0], v.telephone, v.entreprise, d.mode, d.codePostal, d.commune, d.adresse,
         articles, elig.frais, articles + elig.frais, JSON.stringify({ devis: v.numero, versionCgv: VERSION_CGV })]
      )
    ).rows[0];
    await tx.query(
      `insert into commerce.lignes (commande_id, configuration_id, offre, libelle, quantite, prix_unitaire) values ($1,$2,$3,$4,$5,$6)`,
      [c.id, cfg.id, cfg.offre, cfg.libelle, v.quantite, unitaire]
    );
    await tx.query(
      `update commerce.fichiers set utilise=true where id in (
         select (x->>'fichierId')::uuid from commerce.configurations k, jsonb_array_elements(k.donnees->'visuels') x where k.id=$1)`,
      [cfg.id]
    );
    await tx.query(`update commerce.devis set commande_id=$2, etat='accepte', maj_le=now() where id=$1`, [v.id, c.id]);
    await consigner(tx, c.id, "creation", "gestion", { devis: v.numero, par, total: c.total }, null, "attente_paiement");
    await mettreEnFile(tx, {
      cle: `${c.id}:entreprise`,
      destinataire: v.email,
      sujet: `${c.numero} — votre commande Entreprise à régler`,
      titre: "Votre commande est prête à être réglée",
      paragraphes: [
        saluer(v.nom ?? ""),
        `Suite à la proposition ${v.numero}, voici votre commande. Vérifiez-la, puis réglez-la en ligne depuis sa page.`,
        `Régler vaut acceptation de nos conditions de vente (version du ${VERSION_CGV.split("-").reverse().join("/")}, ${baseUrl()}/terms). Un bon à tirer vous sera soumis avant toute fabrication.`,
      ],
      liste: [["Société", v.entreprise ?? "—"], ["Lot", `${v.quantite} × ${cfg.libelle}`], ["Prix unitaire", formatEuros(unitaire)], ["Total", `${formatEuros(c.total)} — TVA non applicable, art. 293 B du CGI`]],
      lien: { libelle: "Voir et régler", url: lienSuivi(c.id) },
      commandeId: c.id,
    });
    return c;
  });
}

// ── Paiement ────────────────────────────────────────────────────────────────

const DUREE_SESSION_MIN = 60;

/**
 * Renvoie l'adresse de paiement d'une commande, en réutilisant la session
 * ouverte. Stripe est appelé HORS transaction : sa lenteur n'immobilise ni
 * verrou ni connexion. Chaque essai est d'abord inscrit en base avec son
 * échéance, si bien qu'un appel interrompu se rejoue à l'identique (même clé
 * d'idempotence, mêmes paramètres) sans créer deux sessions.
 */
export async function ouvrirPaiement(commandeId: string): Promise<string> {
  exigerVenteOuverte();
  const enAttente = (c: Commande) => {
    if (c.etat !== "attente_paiement") {
      throw new ErreurMetier(409, "Cette commande n'attend plus de paiement.", { code: "deja_traitee", suivi: lienSuivi(c.id) });
    }
  };
  const c0 = await lireCommande(commandeId);
  if (!c0) throw new ErreurMetier(404, "Commande introuvable.");
  enAttente(c0);
  let perimee: string | null = null;
  if (c0.stripe_session_id) {
    const s = await stripe().checkout.sessions.retrieve(c0.stripe_session_id);
    if (s.status === "open" && s.url) return s.url;
    if (s.status === "complete") {
      throw new ErreurMetier(409, "Votre paiement est en cours de confirmation.", { code: "deja_traitee", suivi: lienSuivi(c0.id) });
    }
    perimee = c0.stripe_session_id;
  }

  const { c, lignes } = await transaction(async (tx) => {
    const c = await verrouiller(tx, commandeId);
    enAttente(c);
    if (c.stripe_session_id && c.stripe_session_id !== perimee) return { c, lignes: [] as Ligne[] };
    // Un essai inscrit mais sans session est rejoué tel quel s'il reste valable
    // (Stripe exige au moins 30 minutes devant soi).
    const rejouable = !c.stripe_session_id && c.tentatives_paiement > 0 && c.paiement_expire && c.paiement_expire.getTime() > Date.now() + 32 * 60_000;
    const maj = rejouable
      ? c
      : (
          await tx.query<Commande>(
            `update commerce.commandes set tentatives_paiement=tentatives_paiement+1, paiement_expire=$2, stripe_session_id=null, stripe_session_url=null, maj_le=now() where id=$1 returning *`,
            [c.id, new Date(Math.floor(Date.now() / 1000) * 1000 + DUREE_SESSION_MIN * 60_000)]
          )
        ).rows[0];
    const lignes = (await tx.query<Ligne>(`select * from commerce.lignes where commande_id=$1 order by id`, [c.id])).rows;
    return { c: maj, lignes };
  });
  if (c.stripe_session_id && c.stripe_session_url) return c.stripe_session_url; // un autre onglet vient de l'ouvrir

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
      // Sans jeton : cette adresse est connue de Stripe.
      cancel_url: `${baseUrl()}${c.type === "entreprise" ? "/suivi" : "/commande"}`,
      expires_at: Math.floor(c.paiement_expire!.getTime() / 1000),
    },
    { idempotencyKey: `mb-${c.id}-${c.tentatives_paiement}` }
  );
  if (!session.url) throw new ErreurMetier(502, "Le paiement n'a pas pu s'ouvrir. Réessayez.");
  await transaction(async (tx) => {
    const u = await tx.query(
      `update commerce.commandes set stripe_session_id=$2, stripe_session_url=$3, maj_le=now() where id=$1 and tentatives_paiement=$4 and stripe_session_id is null`,
      [c.id, session.id, session.url, c.tentatives_paiement]
    );
    if (u.rowCount) await consigner(tx, c.id, "paiement_ouvert", "systeme", { essai: c.tentatives_paiement });
  });
  return session.url;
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
        : typeof session.livemode === "boolean" && session.livemode !== paiementReel()
          ? "paiement de test sur une boutique réelle, ou l'inverse"
          : c.montant_rembourse > 0
            ? "déjà remboursé chez Stripe"
            : c.etat !== "attente_paiement"
              ? `commande déjà « ${ETAT_LABEL[c.etat]} »`
              : null;
  await tx.query(`update commerce.commandes set stripe_paiement_id=$2, montant_encaisse=$3 where id=$1`, [c.id, pi, session.amount_total]);
  c.stripe_paiement_id = pi;
  c.montant_encaisse = session.amount_total;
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

  const maj = await transiter(tx, c, "payee", "stripe", { paiement: pi }, { paye_le: new Date() });
  await finaliserPaiement(tx, maj);
  return "confirme";
}

/**
 * Tout ce qu'un paiement valide déclenche : facture, confirmation, dossier.
 * Appelée aussi quand la gestion lève un incident de paiement. Rejouable.
 */
export async function finaliserPaiement(tx: Tx, c: Commande) {
  if (!c.paye_le) throw new ErreurMetier(409, "Cette commande n'est pas payée.");
  if (c.montant_encaisse !== c.total || c.montant_rembourse >= c.total) {
    throw new ErreurMetier(409, `Encaissé ${formatEuros(c.montant_encaisse ?? 0)}, remboursé ${formatEuros(c.montant_rembourse)}, attendu ${formatEuros(c.total)} : remboursez ou régularisez avant de valider.`, { code: "montant" });
  }
  if (!c.facture_numero) {
    const numero = await emettre(tx, c, "facture", c.total);
    await tx.query(`update commerce.commandes set facture_numero=$2 where id=$1`, [c.id, numero]);
    c = { ...c, facture_numero: numero };
    if (c.montant_rembourse > 0) await emettre(tx, c, "avoir", c.montant_rembourse);
  }
  await apresPaiement(tx, c);
}

/** Oriente une commande payée : fabrication directe, ou validation graphique. */
async function apresPaiement(tx: Tx, c: Commande) {
  const lignes = (
    await tx.query<Ligne & { avertissements: { message: string }[] }>(
      `select l.*, k.avertissements from commerce.lignes l join commerce.configurations k on k.id=l.configuration_id where l.commande_id=$1 order by l.id`,
      [c.id]
    )
  ).rows;
  const retractable = c.type === "boutique" && lignes.some((l) => l.offre !== "custom");
  const doute = c.type === "entreprise" || lignes.some((l) => l.avertissements.length > 0);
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
      saluer(c.nom),
      `Votre paiement de ${formatEuros(c.total)} est bien reçu.`,
      doute
        ? "Nous vous soumettrons un bon à tirer : rien ne sera fabriqué sans votre accord."
        : "Votre dossier est transmis à la fabrication. Vous pouvez encore ajuster la teinte ou la finition tant qu'elle n'a pas commencé.",
      `Votre facture est disponible sur la page de suivi. Conditions de vente acceptées : version du ${VERSION_CGV.split("-").reverse().join("/")}, ${baseUrl()}/terms — conservez cet e-mail.`,
      c.type === "entreprise"
        ? "Commande professionnelle : conditions de la proposition acceptée."
        : retractable
        ? `Droit de rétractation : 14 jours après la remise de votre baril, sans motif, depuis la page de suivi ou par e-mail à contact@monbaril.fr avec ce texte : « Je vous notifie ma rétractation du contrat portant sur la commande ${c.numero}, commandée le [date], reçue le [date]. Nom, adresse, date. »${lignes.some((l) => l.offre === "custom") ? " Les barils Custom, confectionnés selon vos spécifications, n'y sont pas soumis (art. L.221-28 3° du Code de la consommation)." : ""}`
        : "Votre baril Custom est confectionné selon vos spécifications : il n'est pas soumis au droit de rétractation (art. L.221-28 3° du Code de la consommation). Vos garanties légales s'appliquent pleinement.",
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
    cle: `${c.id}:echec`,
    // Beaucoup de refus sont suivis d'un succès dans la minute.
    siImpayeeDans: 30,
    destinataire: c.email,
    sujet: `${c.numero} — votre paiement n'a pas abouti`,
    titre: "Votre paiement n'a pas abouti",
    paragraphes: [
      saluer(c.nom),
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
    siImpayeeDans: 60,
    destinataire: c.email,
    sujet: `${c.numero} — votre baril vous attend`,
    titre: "Votre configuration est conservée",
    paragraphes: [
      saluer(c.nom),
      "Votre commande n'a pas été payée : rien n'a été débité. Vous pouvez la reprendre là où vous l'avez laissée, pendant sept jours. Ce message est le seul que nous vous enverrons à ce sujet.",
    ],
    lien: { libelle: "Reprendre ma commande", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}

export async function remboursementRecu(tx: Tx, paiementId: string, total: number, complet: boolean, commandeId?: string) {
  const r = await tx.query<Commande>(
    `select * from commerce.commandes where stripe_paiement_id=$1 or id::text=$2 order by (stripe_paiement_id=$1) desc nulls last limit 1 for update`,
    [paiementId, commandeId ?? ""]
  );
  const c = r.rows[0];
  if (!c) {
    await signaler(tx, { cle: `remboursement:${paiementId}:${total}`, gravite: "critique", titre: "Remboursement sans commande correspondante", details: { paiement: paiementId, montant: total } });
    return;
  }
  if (c.stripe_paiement_id && c.stripe_paiement_id !== paiementId) {
    // Le remboursement d'un paiement en double ne touche pas la vraie vente.
    await consigner(tx, c.id, "remboursement_doublon", "stripe", { paiement: paiementId, total });
    await signaler(tx, { cle: `doublon-rembourse:${paiementId}:${total}`, gravite: "info", titre: `${c.numero} : paiement en double remboursé`, details: { montant: total }, commandeId: c.id });
    return;
  }
  if (total <= c.montant_rembourse) return;
  const delta = total - c.montant_rembourse;
  await tx.query(`update commerce.commandes set montant_rembourse=$2, maj_le=now() where id=$1`, [c.id, total]);
  c.montant_rembourse = total;
  await consigner(tx, c.id, "remboursement", "stripe", { total, complet });
  if (c.facture_numero) await emettre(tx, c, "avoir", delta);
  if (complet && c.paye_le && transitionPermise(c.etat, "annulee", "stripe")) {
    await transiter(tx, c, "annulee", "stripe", {});
    return;
  }
  if (complet && c.paye_le && !["annulee", "remise", "cloturee"].includes(c.etat)) {
    // Argent rendu, pièce en cours : quelqu'un doit décider de son sort.
    await signaler(tx, { cle: `rembourse:${c.id}:${total}`, gravite: "critique", titre: `${c.numero} remboursée en cours de fabrication`, details: { etat: ETAT_LABEL[c.etat] }, commandeId: c.id });
    if (c.paye_le && transitionPermise(c.etat, "incident", "stripe")) await transiter(tx, c, "incident", "stripe", { motif: "remboursement total" });
  }
  await mettreEnFile(tx, {
    cle: `${c.id}:rembourse:${total}`,
    destinataire: c.email,
    sujet: `${c.numero} — remboursement émis`,
    titre: "Remboursement émis",
    paragraphes: [saluer(c.nom), `Un remboursement cumulé de ${formatEuros(total)} a été émis sur votre moyen de paiement. L'avoir est disponible sur la page de suivi.`],
    lien: { libelle: "Voir ma commande", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}

/** Rétractation en ligne : enregistrée et accusée immédiatement, traitée par un humain. */
export async function seRetracter(commandeId: string, motif: string) {
  return transaction(async (tx) => {
    const c = await verrouiller(tx, commandeId);
    if (c.retractation_le) return { deja: true };
    const possible = !!c.paye_le && c.etat !== "annulee" && (!c.remise_le || Date.now() - c.remise_le.getTime() <= 15 * 864e5);
    const concernees = (await tx.query<Ligne>(`select * from commerce.lignes where commande_id=$1 and offre <> 'custom'`, [c.id])).rows;
    if (c.type === "entreprise" || !possible || concernees.length === 0) {
      throw new ErreurMetier(409, "Cette commande n'ouvre pas, ou plus, droit à rétractation. Écrivez-nous si vous pensez qu'il s'agit d'une erreur.");
    }
    await tx.query(`update commerce.commandes set retractation_le=now(), maj_le=now() where id=$1`, [c.id]);
    await consigner(tx, c.id, "retractation", "client", { message: motif, lignes: concernees.map((l) => l.id) });
    const liste: [string, string][] = concernees.map((l) => [`Baril ${OFFRE_LABEL[l.offre]} × ${l.quantite}`, l.libelle]);
    const quand = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
    await mettreEnFile(tx, {
      cle: `${c.id}:retractation`,
      destinataire: c.email,
      sujet: `${c.numero} — rétractation enregistrée`,
      titre: "Votre rétractation est enregistrée",
      paragraphes: [saluer(c.nom), `Nous accusons réception de votre rétractation le ${quand} (heure de Paris).`, "Nous revenons vers vous pour le retour, s'il y a lieu, et le remboursement, selon nos conditions de vente."],
      liste,
      lien: { libelle: "Voir ma commande", url: lienSuivi(c.id) },
      commandeId: c.id,
    });
    await signaler(tx, { cle: `retractation:${c.id}`, gravite: "critique", titre: `${c.numero} : rétractation du client`, details: { etat: ETAT_LABEL[c.etat], recue: quand }, commandeId: c.id });
    if (transitionPermise(c.etat, "incident", "systeme")) await transiter(tx, c, "incident", "systeme", { motif: "rétractation" });
    await mettreEnFile(tx, {
      cle: `${c.id}:retractation-atelier`,
      destinataire: emailAtelier(),
      sujet: `[Fabrication] ${c.numero} — ARRÊTER, rétractation du client`,
      titre: "Suspendez cette commande",
      paragraphes: ["Le client s'est rétracté. Ne poursuivez pas la fabrication : la gestion vous indiquera la suite."],
      liste,
      lien: { libelle: "Ouvrir le dossier", url: lienAtelier(c.id) },
      commandeId: c.id,
    });
    return { deja: false };
  });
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
    // Un bon à tirer approuvé ne vaut que pour ce qui a été approuvé.
    await tx.query(`update commerce.commandes set maj_le=now(), bat_envoye_le=null, bat_approuve_le=null where id=$1`, [c.id]);
    if (c.etat === "prete_fabrication" && (c.bat_approuve_le || verdict.avertissements.length > 0)) {
      await transiter(tx, c, "attente_validation_graphique", "systeme", { motif: "modification après accord" });
    }
    await consigner(tx, c.id, "modification", acteur, {
      ligne: l.id, avant: l.libelle, apres: libelle, configurationAvant: l.configuration_id, configurationApres: k.id,
    });
    const avant = `${l.donnees.ral} ${FINITION_INFO[l.donnees.finition].label}`;
    await mettreEnFile(tx, {
      cle: `${c.id}:modif:${k.id}`,
      destinataire: c.email,
      sujet: `${c.numero} — modification enregistrée`,
      titre: "Votre modification est enregistrée",
      paragraphes: [saluer(c.nom), "La fabrication n'avait pas commencé : votre dossier est à jour, sans supplément."],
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
      saluer(c.nom),
      ...(message ? [message] : []),
      "Vérifiez la teinte, la finition, la position et la taille de vos visuels. La fabrication ne commencera qu'après votre accord.",
    ],
    lien: { libelle: "Voir et valider", url: lienSuivi(c.id) },
    commandeId: c.id,
  });
}
