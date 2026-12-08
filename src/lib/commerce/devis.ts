import "server-only";
import { z } from "zod";
import { chiffrerEntreprise, formatEuros, PRIX_UNITAIRE, type Chiffrage } from "@/lib/offre/tarif";
import { transaction, un } from "./db";
import { ErreurMetier } from "./http";
import { numeroDevis } from "./commandes";
import { bonjour, emailGestion, mettreEnFile } from "./emails";
import { baseUrl, lienDevis } from "./jetons";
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
  autre: "Autre",
};

const t = (max: number) =>
  z.string().trim().max(max).transform((s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")).optional().nullable();

export const devisSchema = z.object({
  // Nom et société repartent dans l'accusé de réception : ni lien ni balise.
  company: z.string().trim().min(2, "Société requise").max(120).refine((s) => !identiteSuspecte(s), "La société ne peut contenir ni lien ni adresse"),
  name: z.string().trim().min(2, "Nom requis").max(100).refine((s) => !identiteSuspecte(s), "Le nom ne peut contenir ni lien ni adresse"),
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(254),
  phone: t(30),
  sector: z.string().refine((s) => Object.hasOwn(SECTEURS, s), "Activité requise"),
  quantity: z.coerce.number().int("Quantité entière").min(1, "Quantité requise").max(1000),
  usage: t(300),
  ral: t(60),
  logo: z.boolean().default(false),
  deadline: t(120),
  commune: t(80),
  contraintes: t(1000),
  message: t(3000),
  site: z.string().max(200).optional().nullable(),
  ouvertLe: z.number().optional().nullable(),
});

export interface Devis {
  id: string;
  numero: string;
  entreprise: string;
  nom: string;
  email: string;
  telephone: string | null;
  secteur: string;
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

export async function creerDevis(brut: unknown) {
  const a = devisSchema.safeParse(brut);
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message, { champs: a.error.issues.map((i) => i.path.join(".")) });
  const d = a.data;
  // Pot de miel, envoi éclair ou message publicitaire : un robot croit avoir réussi.
  const liens = compterLiens(d.message) + compterLiens(d.contraintes) + compterLiens(d.usage);
  if (estRobot(d.site, d.ouvertLe) || liens > LIENS_MAX) return { reference: "DEV-0000", chiffrage: { type: "devis" } as Chiffrage, manquants: [] as string[] };

  const chiffrage = chiffrerEntreprise(d.quantity);
  const manquants: string[] = [];
  if (!d.ral) manquants.push("La teinte RAL souhaitée, ou votre charte graphique");
  if (d.logo) manquants.push("Votre logo, en vectoriel (SVG, PDF, AI) ou PNG haute définition");
  if (!d.commune) manquants.push("La commune où iront les barils");
  if (!d.usage && !d.message) manquants.push("L'usage envisagé");

  return transaction(async (tx) => {
    const numero = await numeroDevis(tx);
    const etat = chiffrage.type === "devis" ? "sur_devis" : "proposition_envoyee";
    const r = await tx.query<Devis>(
      `insert into commerce.devis (numero, entreprise, nom, email, telephone, secteur, quantite, usage_prevu, ral, logo,
         echeance, commune, contraintes, message, chiffrage, manquants, etat)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning *`,
      [numero, d.company, d.name, d.email, d.phone, d.sector, d.quantity, d.usage, d.ral, d.logo, d.deadline, d.commune,
       d.contraintes, d.message, JSON.stringify(chiffrage), JSON.stringify(manquants), etat]
    );
    const v = r.rows[0];
    const prix: [string, string][] =
      chiffrage.type === "prix"
        ? [["Prix unitaire", formatEuros(chiffrage.unitaire)], ["Total", formatEuros(chiffrage.total)], ["TVA", "Non applicable, art. 293 B du CGI"]]
        : chiffrage.type === "devis"
          ? [["Prix", "Étude personnalisée (50 unités et plus)"]]
          : [["Prix unitaire", `${formatEuros(PRIX_UNITAIRE.monochrome)} Monochrome · ${formatEuros(PRIX_UNITAIRE.custom)} Custom`]];
    await mettreEnFile(tx, {
      cle: `devis:${v.id}:client`,
      destinataire: d.email,
      sujet: `${numero} — votre proposition MonBaril`,
      titre: chiffrage.type === "devis" ? "Votre demande est entre nos mains" : "Votre proposition est prête",
      paragraphes: [
        bonjour(d.name),
        chiffrage.type === "devis"
          ? "À partir de 50 barils, nous chiffrons chaque projet. Nous revenons vers vous avec une proposition adaptée."
          : "Voici une première proposition, calculée sur notre grille Entreprise. Elle reste indicative jusqu'à validation de la teinte, des visuels et des modalités de remise.",
        ...(manquants.length ? [`Pour aller plus loin, répondez à cet e-mail avec : ${manquants.join(" ; ")}.`] : []),
        ...(chiffrage.type === "prix" ? ["Pour aller vite : composez un baril de votre lot dans le configurateur et indiquez-nous la référence affichée dans le panier. Nous vous enverrons la commande à régler."] : []),
        "Nous travaillons pour l'instant à Dijon et dans son agglomération.",
      ],
      liste: [["Société", d.company], ["Quantité", `${d.quantity} barils`], ...prix],
      lien: { libelle: "Ouvrir la proposition (PDF)", url: lienDevis(v.id) },
      repondreA: emailGestion(),
    });
    await mettreEnFile(tx, {
      cle: `devis:${v.id}:gestion`,
      destinataire: emailGestion(),
      sujet: `${liens ? "[À VÉRIFIER] " : ""}[PRO] ${d.quantity} barils — ${d.company}`,
      titre: `Demande ${numero}`,
      paragraphes: [
        chiffrage.type === "devis" ? "50 unités et plus : chiffrage à valider par vous." : "La proposition standard est déjà partie. Rien à faire, sauf réponse du client.",
        ...(liens ? ["À vérifier : la demande contient un lien, neutralisé ci-dessous. Ne l'ouvrez pas sans être sûr de l'expéditeur."] : []),
        ...(d.message ? [desamorcer(d.message)] : []),
      ],
      liste: [
        ["Société", d.company], ["Contact", `${d.name} — ${d.email}${d.phone ? ` — ${d.phone}` : ""}`],
        ["Activité", SECTEURS[d.sector]], ["Quantité", String(d.quantity)], ...prix,
        ["Teinte", d.ral ?? "—"], ["Logo", d.logo ? "oui" : "non"], ["Échéance", d.deadline ?? "—"], ["Commune", d.commune ?? "—"],
        ...(d.usage ? ([["Usage", desamorcer(d.usage)]] as [string, string][]) : []),
        ...(d.contraintes ? ([["Contraintes", desamorcer(d.contraintes)]] as [string, string][]) : []),
      ],
      lien: { libelle: "Ouvrir la gestion", url: `${baseUrl()}/admin/ventes` },
      repondreA: d.email,
    });
    return { reference: numero, chiffrage, manquants };
  });
}
