import "server-only";
import { z } from "zod";
import { chiffrerEntreprise, formatEuros, PRIX_UNITAIRE, type Chiffrage } from "@/lib/offre/tarif";
import { transaction, un } from "./db";
import { ErreurMetier } from "./http";
import { numeroDevis } from "./commandes";
import { bonjour, emailGestion, mettreEnFile } from "./emails";
import { baseUrl, jeton, lienDevis } from "./jetons";
import { LIENS_MAX, compterLiens, desamorcer, estRobot, identiteSuspecte } from "./antispam";

export const SECTEURS: Record<string, string> = {
  concession: "Concession auto / moto",
  garage: "Garage · Atelier",
  restauration: "Bar · Restaurant · Hôtel",
  retail: "Retail · Showroom",
  evenementiel: "Événementiel · Salon",
  sport: "Salle de sport",
  bureau: "Bureau · Coworking",
  agence: "Agence créative",
  association: "Club · Association",
  autre: "Autre",
};

/** Texte libre ; laissé blanc, il vaut null et n'efface donc jamais une valeur déjà saisie. */
const t = (max: number) =>
  z.string().trim().max(max).transform((s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim() || null).optional().nullable();

/** Vide ou absent : null. Le formulaire envoie "" pour un champ laissé blanc. */
const facultatif = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), s);

// Nom et société repartent dans l'accusé de réception : ni lien ni balise.
const societe = facultatif(z.string().trim().min(2, "Société trop courte").max(120).refine((s) => !identiteSuspecte(s), "La société ne peut contenir ni lien ni adresse").optional().nullable());
const nom = facultatif(z.string().trim().min(2, "Nom trop court").max(100).refine((s) => !identiteSuspecte(s), "Le nom ne peut contenir ni lien ni adresse").optional().nullable());
const telephone = facultatif(z.string().trim().regex(/^[+0-9 ().-]{6,30}$/, "Numéro de téléphone invalide").optional().nullable());
const secteur = facultatif(z.string().refine((s) => Object.hasOwn(SECTEURS, s), "Activité inconnue").optional().nullable());

/** Ce qui précise une demande ; tout est facultatif. */
const details = {
  company: societe,
  name: nom,
  sector: secteur,
  usage: t(300),
  ral: t(60),
  logo: z.boolean().default(false),
  deadline: t(120),
  commune: t(80),
  contraintes: t(1000),
  message: t(3000),
};

/**
 * Une demande commence par l'essentiel : une quantité et une adresse. Le reste
 * arrive à la seconde étape du formulaire, ou d'un coup (agent, ancien client).
 */
export const devisSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(254),
  phone: telephone,
  quantity: z.coerce.number().int("Quantité entière").min(1, "Quantité requise").max(1000),
  ...details,
  site: z.string().max(200).optional().nullable(),
  ouvertLe: z.number().optional().nullable(),
});

export const complementSchema = z.object({ ...details, phone: telephone });

export interface Devis {
  id: string;
  numero: string;
  entreprise: string | null;
  nom: string | null;
  email: string;
  telephone: string | null;
  secteur: string | null;
  quantite: number;
  usage_prevu: string | null;
  ral: string | null;
  logo: boolean;
  echeance: string | null;
  commune: string | null;
  contraintes: string | null;
  message: string | null;
  chiffrage: Chiffrage;
  manquants: string[];
  etat: string;
  relances: number;
  commande_id: string | null;
  cree_le: Date;
}

export const lireDevis = (id: string) => un<Devis>(`select * from commerce.devis where id=$1`, [id]);

/** Pour qui est la demande, en une ligne : société, nom, ou à défaut l'adresse. */
export const pourQui = (v: Pick<Devis, "entreprise" | "nom" | "email">) => [v.entreprise, v.nom].filter(Boolean).join(" - ") || v.email;

function manquantsDe(v: Pick<Devis, "ral" | "logo" | "commune" | "usage_prevu" | "message">) {
  const m: string[] = [];
  if (!v.ral) m.push("La teinte RAL souhaitée, ou votre charte graphique");
  if (v.logo) m.push("Votre logo, en vectoriel (SVG, PDF, AI) ou PNG haute définition");
  if (!v.commune) m.push("La commune où iront les barils");
  if (!v.usage_prevu && !v.message) m.push("L'usage envisagé");
  return m;
}

function prixDe(chiffrage: Chiffrage): [string, string][] {
  return chiffrage.type === "prix"
    ? [["Prix unitaire", formatEuros(chiffrage.unitaire)], ["Total", formatEuros(chiffrage.total)], ["TVA", "Non applicable, art. 293 B du CGI"]]
    : chiffrage.type === "devis"
      ? [["Prix", "Étude personnalisée (50 unités et plus)"]]
      : [["Prix unitaire", `${formatEuros(PRIX_UNITAIRE.monochrome)} Monochrome · ${formatEuros(PRIX_UNITAIRE.custom)} Custom`]];
}

/** Tout ce que la gestion doit voir d'une demande, liens désamorcés. */
function ficheGestion(v: Devis): [string, string][] {
  const opt = (k: string, x: string | null | undefined): [string, string][] => (x ? [[k, desamorcer(x)]] : []);
  return [
    ["Société", v.entreprise ?? "—"],
    ["Contact", [v.nom, v.email, v.telephone].filter(Boolean).join(" — ")],
    ["Activité", v.secteur ? SECTEURS[v.secteur] : "—"],
    ["Quantité", String(v.quantite)],
    ...prixDe(v.chiffrage),
    ["Teinte", v.ral ?? "—"],
    ["Logo", v.logo ? "oui" : "non"],
    ["Échéance", v.echeance ?? "—"],
    ["Commune", v.commune ?? "—"],
    ...opt("Usage", v.usage_prevu),
    ...opt("Contraintes", v.contraintes),
  ];
}

const liensDe = (v: Partial<Record<"message" | "contraintes" | "usage", string | null | undefined>>) =>
  compterLiens(v.message) + compterLiens(v.contraintes) + compterLiens(v.usage);

const ALERTE_LIEN = "À vérifier : la demande contient un lien, neutralisé ci-dessous. Ne l'ouvrez pas sans être sûr de l'expéditeur.";

/** Une demande « complète » a de quoi chiffrer sans revenir vers le client. */
const complete = (v: Pick<Devis, "entreprise" | "nom" | "secteur">) => !!(v.entreprise && v.nom && v.secteur);

export async function creerDevis(brut: unknown) {
  const a = devisSchema.safeParse(brut);
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message, { champs: a.error.issues.map((i) => i.path.join(".")) });
  const d = a.data;
  // Pot de miel, envoi éclair ou message publicitaire : un robot croit avoir réussi.
  const liens = liensDe(d);
  if (estRobot(d.site, d.ouvertLe) || liens > LIENS_MAX) {
    return { reference: "DEV-0000", chiffrage: { type: "devis" } as Chiffrage, manquants: [] as string[], id: null, jeton: null };
  }

  const chiffrage = chiffrerEntreprise(d.quantity);

  return transaction(async (tx) => {
    const numero = await numeroDevis(tx);
    const etat = chiffrage.type === "devis" ? "sur_devis" : "proposition_envoyee";
    const v = (
      await tx.query<Devis>(
        `insert into commerce.devis (numero, entreprise, nom, email, telephone, secteur, quantite, usage_prevu, ral, logo,
           echeance, commune, contraintes, message, chiffrage, manquants, etat)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'[]',$16) returning *`,
        [numero, d.company ?? null, d.name ?? null, d.email, d.phone ?? null, d.sector ?? null, d.quantity, d.usage, d.ral, d.logo, d.deadline, d.commune,
         d.contraintes, d.message, JSON.stringify(chiffrage), etat]
      )
    ).rows[0];
    const manquants = manquantsDe(v);
    await tx.query(`update commerce.devis set manquants=$2 where id=$1`, [v.id, JSON.stringify(manquants)]);
    const entier = complete(v);

    await mettreEnFile(tx, {
      cle: `devis:${v.id}:client`,
      destinataire: d.email,
      sujet: `${numero} — votre proposition MonBaril`,
      titre: chiffrage.type === "devis" ? "Votre demande est entre nos mains" : "Votre proposition est prête",
      paragraphes: [
        bonjour(d.name ?? ""),
        chiffrage.type === "devis"
          ? "À partir de 50 barils, nous chiffrons chaque projet. Nous revenons vers vous avec une proposition adaptée."
          : "Voici une première proposition, calculée sur notre grille Entreprise. Elle reste indicative jusqu'à validation de la teinte, des visuels et des modalités de remise.",
        // Envoyée dès la première étape : la liste des pièces attendues n'a de
        // sens que si la personne a déjà tout dit.
        ...(entier && manquants.length ? [`Pour aller plus loin, répondez à cet e-mail avec : ${manquants.join(" ; ")}.`] : []),
        ...(chiffrage.type === "prix" ? ["Pour aller vite : composez un baril de votre lot dans le configurateur et indiquez-nous la référence affichée dans le panier. Nous vous enverrons la commande à régler."] : []),
        "Nous travaillons pour l'instant à Dijon et dans son agglomération.",
      ],
      liste: [...(d.company ? ([["Société", d.company]] as [string, string][]) : []), ["Quantité", `${d.quantity} barils`], ...prixDe(chiffrage)],
      lien: { libelle: "Ouvrir la proposition (PDF)", url: lienDevis(v.id) },
      repondreA: emailGestion(),
    });
    await mettreEnFile(tx, {
      cle: `devis:${v.id}:gestion`,
      destinataire: emailGestion(),
      sujet: `${liens ? "[À VÉRIFIER] " : ""}[PRO] ${d.quantity} barils — ${pourQui(v)}`,
      titre: `Demande ${numero}`,
      paragraphes: [
        chiffrage.type === "devis" ? "50 unités et plus : chiffrage à valider par vous." : "La proposition standard est déjà partie. Rien à faire, sauf réponse du client.",
        ...(entier ? [] : ["La personne a laissé son contact ; le détail suivra si elle complète le formulaire. Sinon, rappelez-la : elle a déjà reçu son prix."]),
        ...(liens ? [ALERTE_LIEN] : []),
        ...(d.message ? [desamorcer(d.message)] : []),
      ],
      liste: ficheGestion(v),
      lien: { libelle: "Ouvrir la gestion", url: `${baseUrl()}/admin/ventes` },
      repondreA: d.email,
    });
    return { reference: numero, chiffrage, manquants, id: v.id, jeton: jeton("devis", v.id) };
  });
}

/**
 * Seconde étape du formulaire : la personne précise sa demande. Un champ déjà
 * renseigné n'est jamais effacé par un champ laissé vide. La gestion reçoit la
 * fiche complète une fois ; un second complément ne la réveille pas.
 */
export async function completerDevis(id: string, brut: unknown) {
  const a = complementSchema.safeParse(brut);
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message, { champs: a.error.issues.map((i) => i.path.join(".")) });
  const d = a.data;
  const liens = liensDe(d);
  return transaction(async (tx) => {
    const avant = (await tx.query<Devis>(`select * from commerce.devis where id=$1 for update`, [id])).rows[0];
    if (!avant) throw new ErreurMetier(404, "Demande introuvable.");
    if (avant.commande_id || ["accepte", "refuse", "opposition", "clos"].includes(avant.etat)) {
      throw new ErreurMetier(409, "Cette demande est déjà traitée. Répondez à l'e-mail reçu pour la modifier.");
    }
    if (Date.now() - new Date(avant.cree_le).getTime() > 24 * 3600 * 1000) {
      throw new ErreurMetier(409, "Cette demande date de plus d'un jour. Répondez à l'e-mail reçu pour la compléter.");
    }
    // Publicité : rien n'est enregistré, le robot croit avoir réussi.
    if (liens > LIENS_MAX) return { reference: avant.numero, manquants: avant.manquants };

    const v = (
      await tx.query<Devis>(
        `update commerce.devis set
           entreprise=coalesce($2, entreprise), nom=coalesce($3, nom), secteur=coalesce($4, secteur), telephone=coalesce($5, telephone),
           usage_prevu=coalesce($6, usage_prevu), ral=coalesce($7, ral), logo=(logo or $8), echeance=coalesce($9, echeance),
           commune=coalesce($10, commune), contraintes=coalesce($11, contraintes), message=coalesce($12, message), maj_le=now()
         where id=$1 returning *`,
        [id, d.company ?? null, d.name ?? null, d.sector ?? null, d.phone ?? null, d.usage ?? null, d.ral ?? null, d.logo,
         d.deadline ?? null, d.commune ?? null, d.contraintes ?? null, d.message ?? null]
      )
    ).rows[0];
    const manquants = manquantsDe(v);
    await tx.query(`update commerce.devis set manquants=$2 where id=$1`, [id, JSON.stringify(manquants)]);

    await mettreEnFile(tx, {
      cle: `devis:${id}:complement`,
      destinataire: emailGestion(),
      sujet: `${liens ? "[À VÉRIFIER] " : ""}[PRO] ${v.numero} complétée — ${pourQui(v)}`,
      titre: `${v.numero} : le détail`,
      paragraphes: [
        "La personne a complété sa demande.",
        ...(liens ? [ALERTE_LIEN] : []),
        ...(v.message ? [desamorcer(v.message)] : []),
      ],
      liste: ficheGestion(v),
      lien: { libelle: "Ouvrir la gestion", url: `${baseUrl()}/admin/ventes` },
      repondreA: v.email,
    });
    return { reference: v.numero, manquants };
  });
}
