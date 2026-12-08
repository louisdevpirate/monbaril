import "server-only";
import { z } from "zod";
import { FUT } from "@/lib/offre/produit";
import { REMISE } from "@/lib/offre/territoire";
import { q, transaction, un, type Tx } from "./db";
import { ErreurMetier } from "./http";
import { numeroTicket, type Commande } from "./commandes";
import { bonjour, emailGestion, mettreEnFile } from "./emails";
import { baseUrl, lienSuivi, lienTicket } from "./jetons";
import { ETAT_LABEL, modifiable } from "./etats";
import { CATEGORIES, type Categorie } from "./categories";
import { LIENS_MAX, compterLiens, desamorcer, estRobot, identiteSuspecte } from "./antispam";

/**
 * SAV déterministe. Chaque catégorie a une résolution : soit une réponse tirée
 * de faits vérifiés, soit une action sur la commande, soit une escalade. Aucune
 * réponse n'est inventée, aucun engagement financier n'est pris.
 */
export { CATEGORIES, type Categorie };

export interface Ticket {
  id: string;
  numero: string;
  email: string;
  nom: string;
  commande_id: string | null;
  categorie: Categorie;
  sujet: string;
  etat: "ouvert" | "attente_client" | "escalade" | "resolu";
  motif_escalade: string | null;
  cree_le: Date;
  maj_le: Date;
}
export interface MessageTicket { id: string; auteur: "client" | "systeme" | "equipe"; contenu: string; le: Date }

interface Resolution {
  reponse: string;
  etat: Ticket["etat"];
  motif?: string;
}

const SENSIBLE = /(avocat|huissier|tribunal|mise en demeure|plainte|signal[ -]?conso|dgccrf|bless|coup[ée]|arnaque|escroqu|presse|journalist)/i;

/** Décide quoi répondre. Pure : testée seule. */
export function resoudre(categorie: Categorie, message: string, c: Commande | null): Resolution {
  if (SENSIBLE.test(message)) {
    return {
      reponse: "Votre message est transmis à une personne de l'équipe, qui vous répondra directement. Merci de ne rien jeter (emballage, photos, échanges) en attendant.",
      etat: "escalade",
      motif: "contenu sensible",
    };
  }
  const avecCommande: Categorie[] = ["modification", "suivi", "paiement", "retard", "defaut", "erreur", "annulation"];
  if (avecCommande.includes(categorie) && !c) {
    return {
      reponse: "Nous n'avons pas trouvé de commande avec ce numéro et cette adresse e-mail. Vérifiez le numéro (format MB-2026-0001, en objet de votre e-mail de confirmation) et répondez ici avec le bon numéro.",
      etat: "attente_client",
    };
  }
  const suivi = c ? `Commande ${c.numero} — état actuel : ${ETAT_LABEL[c.etat]}.` : "";
  switch (categorie) {
    case "dimensions":
      return {
        reponse: `Un baril mesure ${FUT.hauteur} mm de haut et ${FUT.diametre} mm de diamètre, pour environ ${FUT.masseKg} kg. Vérifiez la largeur de vos passages (porte, escalier) : comptez 60 cm. Si cela répond à votre question, rien d'autre à faire ; sinon, répondez ici.`,
        etat: "resolu",
      };
    case "couleur":
      return {
        reponse: "Le configurateur propose les teintes RAL en vente, en brillant, mat ou grainé. L'écran ne restitue pas exactement une teinte : seule la référence RAL fait foi, et un nuancier physique chez un vendeur de peinture permet de vérifier. Dites-nous la référence qui vous fait hésiter si vous souhaitez un avis.",
        etat: "resolu",
      };
    case "personnalisation":
      return {
        reponse: "Avec l'offre Custom, vous importez vos visuels (PNG, JPEG ou WebP, 4 Mo maximum) et vous les placez sur les trois bandes du baril. Le configurateur indique si la résolution suffit. La création graphique n'est pas incluse. Pour un logo vectoriel ou cinq barils et plus, passez par la page Entreprise.",
        etat: "resolu",
      };
    case "produit":
      return {
        reponse: `Nos barils sont de vrais fûts d'acier, thermolaqués à la commande. Vente locale autour de Dijon : ${REMISE.retrait.lieu}, retrait gratuit sur rendez-vous. Les réponses détaillées sont sur la page Questions fréquentes. Si la vôtre n'y est pas, répondez ici : une personne vous lira.`,
        etat: "attente_client",
      };
    case "suivi":
      return { reponse: `${suivi} Chaque étape confirmée par la fabrication apparaît sur votre page de suivi : ${lienSuivi(c!.id)}`, etat: "resolu" };
    case "modification":
      return modifiable(c!.etat)
        ? {
            reponse: `${suivi} La fabrication n'a pas commencé : vous pouvez changer la teinte ou la finition vous-même, sans supplément, sur votre page de suivi : ${lienSuivi(c!.id)} — Pour toute autre modification, répondez ici avec le détail : la demande sera étudiée avant le début de la fabrication.`,
            etat: "attente_client",
          }
        : c!.etat === "attente_paiement"
          ? { reponse: `${suivi} Elle n'est pas encore payée : recomposez simplement votre baril dans le configurateur, l'ancienne commande s'annulera d'elle-même.`, etat: "resolu" }
          : {
              reponse: `${suivi} La fabrication ayant commencé, nous ne pouvons pas accepter automatiquement une modification : elle pourrait entraîner un coût ou être impossible. Nous vérifions avec l'atelier et revenons vers vous avec une réponse claire.`,
              etat: "escalade",
              motif: "modification après début de fabrication",
            };
    case "fichier":
      return {
        reponse: "Pour un rendu net : PNG ou JPEG, au moins 1 500 pixels de large pour un visuel d'environ 25 cm, fond transparent si c'est un logo. Réexportez l'original plutôt qu'une capture d'écran, puis importez-le à nouveau. Si vous n'avez que ce fichier, répondez ici : nous vous dirons jusqu'à quelle taille il reste exploitable.",
        etat: "attente_client",
      };
    case "paiement":
      return c!.etat === "attente_paiement"
        ? { reponse: `${suivi} Rien n'a été débité. Vous pouvez reprendre le paiement ici : ${lienSuivi(c!.id)} — Si votre banque affiche une opération en attente, elle s'annule d'elle-même sous quelques jours.`, etat: "attente_client" }
        : c!.paye_le
          ? { reponse: `${suivi} Votre paiement est bien reçu. Si vous constatez un second débit, répondez ici avec sa date : nous vérifions immédiatement.`, etat: "attente_client" }
          : { reponse: `${suivi} Nous vérifions votre paiement et revenons vers vous.`, etat: "escalade", motif: "paiement à vérifier" };
    case "retard":
      return {
        reponse: `${suivi} Nous interrogeons la fabrication et vous répondons avec une information confirmée, pas une estimation.`,
        etat: "escalade",
        motif: "retard signalé",
      };
    case "defaut":
    case "erreur":
      return {
        reponse: `Nous sommes désolés. Pour traiter vite : envoyez à contact@monbaril.fr, avec la référence de cette demande, deux ou trois photos (vue d'ensemble, détail) et une phrase sur ce qui ne va pas. ${suivi} Vos garanties légales s'appliquent ; n'essayez pas de réparer vous-même.`,
        etat: "escalade",
        motif: categorie === "defaut" ? "défaut produit" : "erreur de personnalisation",
      };
    case "annulation":
      return {
        reponse: `${suivi} ${
          c!.etat === "attente_paiement"
            ? "Elle n'est pas payée : elle s'annulera d'elle-même, vous n'avez rien à faire."
            : "Votre demande est enregistrée à la date d'aujourd'hui et transmise à la personne habilitée à décider d'un remboursement. Les conditions (rétractation, produits personnalisés) figurent dans nos conditions de vente."
        }`,
        etat: c!.etat === "attente_paiement" ? "resolu" : "escalade",
        motif: "annulation ou remboursement",
      };
    case "reclamation":
      return { reponse: "Votre réclamation est enregistrée et transmise à une personne de l'équipe, qui vous répondra directement.", etat: "escalade", motif: "réclamation" };
    default:
      return { reponse: "Merci, votre message est bien arrivé. Une personne de l'équipe vous répondra.", etat: "escalade", motif: "demande libre" };
  }
}

const schema = z.object({
  cleIdempotence: z.string().uuid().optional(),
  nom: z.string().trim().min(2, "Nom requis").max(100).refine((s) => !identiteSuspecte(s), "Le nom ne peut contenir ni lien ni adresse"),
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(254),
  categorie: z.enum(Object.keys(CATEGORIES) as [Categorie, ...Categorie[]]),
  commande: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().min(5, "Décrivez votre demande").max(4000),
  site: z.string().max(200).optional().nullable(),
  ouvertLe: z.number().optional().nullable(),
});

const trouverCommande = async (tx: Tx, numero: string | null | undefined, email: string) =>
  numero
    ? (await tx.query<Commande>(`select * from commerce.commandes where upper(numero)=upper($1) and lower(email)=lower($2)`, [numero, email])).rows[0] ?? null
    : null;

async function escalader(tx: Tx, t: Ticket, c: Commande | null, message: string) {
  await mettreEnFile(tx, {
    cle: `ticket:${t.id}:escalade:${t.maj_le instanceof Date ? t.maj_le.getTime() : Date.now()}`,
    destinataire: emailGestion(),
    sujet: `[SAV] ${t.numero} — ${t.motif_escalade ?? CATEGORIES[t.categorie]}`,
    titre: `${t.numero} attend une décision`,
    paragraphes: [
      ...(compterLiens(message) ? ["À vérifier : le message contient un lien, neutralisé ci-dessous."] : []),
      desamorcer(message.slice(0, 1500)),
    ],
    liste: [
      ["Motif", t.motif_escalade ?? "—"],
      ["Client", `${t.nom} — ${t.email}`],
      ["Commande", c ? `${c.numero} — ${ETAT_LABEL[c.etat]}` : "non rattachée"],
    ],
    lien: { libelle: "Répondre depuis la gestion", url: `${baseUrl()}/admin/ventes?onglet=sav` },
    repondreA: t.email,
  });
}

/** Aucun lien signé à l'écran : il ne part que vers l'adresse de la commande. */
const sansLien = (t: string) => t.replace(/https?:\/\/\S+/g, "(lien envoyé par e-mail)");

export async function ouvrirTicket(brut: unknown) {
  const a = schema.safeParse(brut);
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message);
  const d = a.data;
  // Pot de miel, envoi éclair ou message publicitaire : un robot croit avoir réussi.
  if (estRobot(d.site, d.ouvertLe) || compterLiens(d.message) > LIENS_MAX) return { numero: "SAV-0000", reponse: "Merci.", etat: "resolu" as const, url: null };
  return transaction(async (tx) => {
    if (d.cleIdempotence) {
      const ex = (await tx.query<Ticket>(`select * from commerce.tickets where cle_idempotence=$1`, [d.cleIdempotence])).rows[0];
      if (ex) {
        const m = (await tx.query<MessageTicket>(`select * from commerce.messages where ticket_id=$1 and auteur='systeme' order by id limit 1`, [ex.id])).rows[0];
        return { numero: ex.numero, reponse: sansLien(m?.contenu ?? ""), etat: ex.etat, url: null };
      }
    }
    const c = await trouverCommande(tx, d.commande, d.email);
    const r = resoudre(d.categorie, d.message, c);
    const t = (
      await tx.query<Ticket>(
        `insert into commerce.tickets (numero, cle_idempotence, email, nom, commande_id, categorie, sujet, etat, motif_escalade)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
        [await numeroTicket(tx), d.cleIdempotence ?? null, d.email, d.nom, c?.id ?? null, d.categorie, CATEGORIES[d.categorie], r.etat, r.motif ?? null]
      )
    ).rows[0];
    await tx.query(`insert into commerce.messages (ticket_id, auteur, contenu) values ($1,'client',$2),($1,'systeme',$3)`, [t.id, d.message, r.reponse]);
    if (c) {
      await tx.query(
        `insert into commerce.evenements (commande_id, type, acteur, details) values ($1,'sav','client',$2)`,
        [c.id, JSON.stringify({ ticket: t.numero, categorie: d.categorie })]
      );
    }
    await mettreEnFile(tx, {
      cle: `ticket:${t.id}:accuse`,
      destinataire: d.email,
      sujet: `${t.numero} — ${CATEGORIES[d.categorie]}`,
      titre: r.etat === "escalade" ? "Votre demande est prise en charge" : "Voici notre réponse",
      // Les liens signés d'une commande ne partent que vers son adresse : elle
      // a été vérifiée plus haut (numéro ET e-mail).
      paragraphes: [bonjour(d.nom), r.reponse],
      lien: { libelle: "Répondre ou clore la demande", url: lienTicket(t.id) },
      commandeId: c?.id,
    });
    if (r.etat === "escalade") await escalader(tx, t, c, d.message);
    // La réponse à l'écran n'expose jamais un lien signé : quiconque connaît un
    // numéro et un e-mail pourrait sinon prendre la main sur la commande.
    return { numero: t.numero, reponse: sansLien(r.reponse), etat: r.etat, url: null };
  });
}

export const lireTicket = (id: string) => un<Ticket>(`select * from commerce.tickets where id=$1`, [id]);
export const lireMessages = (id: string) => q<MessageTicket>(`select * from commerce.messages where ticket_id=$1 order by id`, [id]);

export async function repondreTicket(id: string, auteur: "client" | "equipe", contenu: string, cloturer: boolean) {
  return transaction(async (tx) => {
    const t = (await tx.query<Ticket>(`select * from commerce.tickets where id=$1 for update`, [id])).rows[0];
    if (!t) throw new ErreurMetier(404, "Demande introuvable.");
    const texte = contenu.trim().slice(0, 4000);
    if (!texte && !cloturer) throw new ErreurMetier(422, "Votre message est vide.");
    const m = texte
      ? (await tx.query<{ id: string }>(`insert into commerce.messages (ticket_id, auteur, contenu) values ($1,$2,$3) returning id`, [id, auteur, texte])).rows[0]
      : null;
    // Un client qui répond n'est pas satisfait de la réponse automatique : un
    // humain prend le relais, il ne reçoit jamais deux fois la même réponse.
    const etat: Ticket["etat"] = cloturer ? "resolu" : auteur === "client" ? "escalade" : "attente_client";
    const maj = (
      await tx.query<Ticket>(
        `update commerce.tickets set etat=$2, motif_escalade=case when $2='escalade' then coalesce(motif_escalade,'réponse du client') else motif_escalade end, maj_le=now() where id=$1 returning *`,
        [id, etat]
      )
    ).rows[0];
    if (auteur === "client" && !cloturer) {
      let c: Commande | null = null;
      if (!maj.commande_id) {
        const num = /MB-\d{4}-\d{4,}/i.exec(texte)?.[0];
        c = await trouverCommande(tx, num, maj.email);
        if (c) await tx.query(`update commerce.tickets set commande_id=$2 where id=$1`, [id, c.id]);
      } else {
        c = (await tx.query<Commande>(`select * from commerce.commandes where id=$1`, [maj.commande_id])).rows[0];
      }
      await escalader(tx, maj, c, texte);
    }
    if (auteur === "equipe" && m) {
      await mettreEnFile(tx, {
        cle: `ticket:${id}:rep:${m.id}`,
        destinataire: maj.email,
        sujet: `${maj.numero} — notre réponse`,
        titre: "Notre réponse",
        paragraphes: [bonjour(maj.nom), ...texte.split(/\n{2,}/)],
        lien: { libelle: "Voir l'échange", url: lienTicket(id) },
        commandeId: maj.commande_id ?? undefined,
      });
    }
    return maj;
  });
}
