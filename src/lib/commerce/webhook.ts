import "server-only";
import type Stripe from "stripe";
import { transaction } from "./db";
import { confirmerPaiement, paiementEchoue, remboursementRecu, sessionExpiree, transiter, verrouiller, type Commande } from "./commandes";
import { signaler } from "./incidents";
import { transitionPermise } from "./etats";

/**
 * Un événement, une transaction. L'identifiant Stripe est inséré d'abord : un
 * doublon s'arrête là. Si le traitement échoue, tout est annulé — y compris la
 * marque « reçu » — et Stripe rejouera.
 */
export async function traiterEvenement(e: Stripe.Event): Promise<{ doublon: boolean; resultat: string }> {
  return transaction(async (tx) => {
    const r = await tx.query(
      `insert into commerce.evenements_stripe (id, type) values ($1,$2) on conflict do nothing returning id`,
      [e.id, e.type]
    );
    if (!r.rowCount) return { doublon: true, resultat: "doublon" };
    let resultat = "ignore";
    switch (e.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        resultat = await confirmerPaiement(tx, e.data.object as Stripe.Checkout.Session);
        break;
      case "checkout.session.expired":
        await sessionExpiree(tx, e.data.object as Stripe.Checkout.Session);
        resultat = "expiree";
        break;
      case "checkout.session.async_payment_failed": {
        const s = e.data.object as Stripe.Checkout.Session;
        await paiementEchoue(tx, s.metadata?.commande_id ?? "", "paiement différé refusé");
        resultat = "echec";
        break;
      }
      case "payment_intent.payment_failed": {
        const pi = e.data.object as Stripe.PaymentIntent;
        await paiementEchoue(tx, pi.metadata?.commande_id ?? "", pi.last_payment_error?.code ?? "refus");
        resultat = "echec";
        break;
      }
      case "charge.refunded": {
        const ch = e.data.object as Stripe.Charge;
        const pi = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
        if (pi) await remboursementRecu(tx, pi, ch.amount_refunded, ch.refunded, ch.metadata?.commande_id);
        resultat = "remboursement";
        break;
      }
      case "charge.dispute.created": {
        const d = e.data.object as Stripe.Dispute;
        const pi = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id;
        const c = (await tx.query<Commande>(`select * from commerce.commandes where stripe_paiement_id=$1`, [pi ?? ""])).rows[0];
        await signaler(tx, {
          cle: `litige:${d.id}`,
          gravite: "critique",
          titre: `Litige bancaire${c ? ` sur ${c.numero}` : ""}`,
          details: { montant: d.amount, motif: d.reason, reponse_avant: d.evidence_details?.due_by ?? "" },
          commandeId: c?.id,
        });
        // On ne fabrique pas une pièce dont le paiement est contesté.
        if (c && transitionPermise(c.etat, "incident", "stripe")) await transiter(tx, await verrouiller(tx, c.id), "incident", "stripe", { litige: d.id });
        resultat = "litige";
        break;
      }
    }
    await tx.query(`update commerce.evenements_stripe set resultat=$2 where id=$1`, [e.id, resultat]);
    return { doublon: false, resultat };
  });
}
