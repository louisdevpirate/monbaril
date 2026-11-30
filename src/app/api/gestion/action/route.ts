import { NextResponse, after } from "next/server";
import { z } from "zod";
import { q, transaction } from "@/lib/commerce/db";
import { ErreurMetier, lireJson, route } from "@/lib/commerce/http";
import { exigerAdmin } from "@/lib/commerce/admin";
import { consigner, conversionSchema, convertirDevis, envoyerBat, finaliserPaiement, transiter, verrouiller } from "@/lib/commerce/commandes";
import { ETATS } from "@/lib/commerce/etats";
import { repondreTicket } from "@/lib/commerce/sav";
import { bonjour, mettreEnFile, traiterEnvois } from "@/lib/commerce/emails";
import { lienSuivi } from "@/lib/commerce/jetons";
import { stripe } from "@/lib/commerce/stripe";

const id = z.string().uuid();
const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("etat"), id, vers: z.enum(ETATS), message: z.string().trim().max(1500).default("") }),
  z.object({ type: z.literal("informer"), id, message: z.string().trim().min(10, "Écrivez le message au client.").max(1500) }),
  z.object({ type: z.literal("bat"), id, message: z.string().trim().max(1500).default("") }),
  z.object({ type: z.literal("rembourser"), id, montant: z.number().int().positive(), confirmation: z.string(), cle: z.string().uuid() }),
  z.object({ type: z.literal("couts"), id, couts: z.record(z.string().max(40), z.number().int().min(0).max(10_000_000)) }),
  conversionSchema.extend({ type: z.literal("convertir") }),
  z.object({ type: z.literal("note"), id, note: z.string().max(2000) }),
  z.object({ type: z.literal("ticket"), id, message: z.string().max(4000).default(""), cloturer: z.boolean().default(false) }),
  z.object({ type: z.literal("devis"), id, etat: z.enum(["a_traiter", "proposition_envoyee", "sur_devis", "accepte", "refuse", "opposition", "clos"]) }),
  z.object({
    type: z.literal("prospect"), id,
    statut: z.enum(["a_contacter", "contacte", "reponse_positive", "renseignements", "devis", "commande_potentielle", "refus", "opposition", "cloture"]),
    note: z.string().max(2000).optional(),
    prochaine: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  }),
  z.object({ type: z.literal("incident"), id: z.string().regex(/^\d+$/) }),
]);

export const POST = route(async (req: Request) => {
  const u = await exigerAdmin();
  const a = schema.safeParse(await lireJson(req, 20_000));
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message);
  const d = a.data;
  switch (d.type) {
    case "etat":
      await transaction(async (tx) => {
        const c = await verrouiller(tx, d.id);
        const maj = await transiter(tx, c, d.vers, "gestion", { par: u.id, message: d.message }, d.vers === "remise" ? { remise_le: new Date() } : {});
        // Incident de paiement levé : facture, confirmation et dossier partent comme d'habitude.
        if (d.vers === "payee") await finaliserPaiement(tx, maj);
      });
      break;
    case "bat":
      await transaction(async (tx) => envoyerBat(tx, await verrouiller(tx, d.id), "gestion", d.message));
      break;
    case "rembourser": {
      // L'argent sort : saisie du numéro exigée, et le webhook fait foi ensuite.
      const c = await transaction(async (tx) => {
        const c = await verrouiller(tx, d.id);
        const deja = await tx.query(`select 1 from commerce.evenements where commande_id=$1 and type='remboursement_demande' and details->>'cle'=$2`, [d.id, d.cle]);
        if (deja.rowCount) throw new ErreurMetier(409, "Ce remboursement a déjà été demandé.");
        const r = await tx.query<{ n: string }>(`select coalesce(sum((details->>'montant')::int),0) n from commerce.evenements where commande_id=$1 and type='remboursement_demande' and details->>'cle' <> $2`, [d.id, d.cle]);
        return { ...c, engage: Math.max(c.montant_rembourse, Number(r.rows[0].n)) };
      });
      if (d.confirmation !== c.numero) throw new ErreurMetier(422, "Recopiez le numéro de commande pour confirmer.");
      if (!c.stripe_paiement_id) throw new ErreurMetier(409, "Aucun paiement à rembourser.");
      if (c.engage + d.montant > c.total) throw new ErreurMetier(422, "Montant supérieur à ce qui reste encaissé.");
      await stripe().refunds.create(
        { payment_intent: c.stripe_paiement_id, amount: d.montant, metadata: { commande_id: c.id } },
        { idempotencyKey: `mb-refund-${c.id}-${d.cle}` }
      );
      await transaction(async (tx) => {
        const deja = await tx.query(`select 1 from commerce.evenements where commande_id=$1 and type='remboursement_demande' and details->>'cle'=$2`, [d.id, d.cle]);
        if (!deja.rowCount) await consigner(tx, d.id, "remboursement_demande", "gestion", { par: u.id, montant: d.montant, cle: d.cle });
      });
      break;
    }
    case "informer":
      // Retard confirmé, rendez-vous, précision : un message réel, jamais un statut inventé.
      await transaction(async (tx) => {
        const c = await verrouiller(tx, d.id);
        await consigner(tx, d.id, "message_client", "gestion", { par: u.id, message: d.message });
        const n = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1`, [d.id])).rows[0].n;
        await mettreEnFile(tx, {
          cle: `${d.id}:info:${n}`,
          destinataire: c.email,
          sujet: `${c.numero} — des nouvelles de votre commande`,
          titre: "Des nouvelles de votre commande",
          paragraphes: [bonjour(c.nom), ...d.message.split(/\n{2,}/)],
          lien: { libelle: "Suivre ma commande", url: lienSuivi(d.id) },
          commandeId: d.id,
        });
      });
      break;
    case "couts":
      await transaction(async (tx) => {
        await tx.query(`update commerce.commandes set couts_reels=$2 where id=$1`, [d.id, JSON.stringify(d.couts)]);
        await consigner(tx, d.id, "couts", "gestion", { par: u.id, ...d.couts });
      });
      break;
    case "convertir":
      await convertirDevis(d, u.id);
      break;
    case "note":
      await q(`update commerce.commandes set note_interne=$2 where id=$1`, [d.id, d.note]);
      break;
    case "ticket":
      await repondreTicket(d.id, "equipe", d.message, d.cloturer);
      break;
    case "devis":
      await q(`update commerce.devis set etat=$2, maj_le=now() where id=$1`, [d.id, d.etat]);
      break;
    case "prospect":
      await q(
        `update commerce.prospects set
           relances = relances + case when statut='contacte' and $2='contacte' then 1 else 0 end,
           statut=$2, note=coalesce($3,note), prochaine_date=coalesce($4,prochaine_date), maj_le=now()
         where id=$1 and statut <> 'opposition' and not (statut='contacte' and $2='contacte' and relances >= 2)`,
        [d.id, d.statut, d.note ?? null, d.prochaine ?? null]
      );
      break;
    case "incident":
      await q(`update commerce.incidents set resolu_le=now() where id=$1`, [d.id]);
      break;
  }
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ ok: true });
});
