import { NextResponse, after } from "next/server";
import { transaction, un } from "@/lib/commerce/db";
import { ErreurMetier, route } from "@/lib/commerce/http";
import { confirmerPaiement, lireLignes, type Commande } from "@/lib/commerce/commandes";
import { lienSuivi } from "@/lib/commerce/jetons";
import { stripe } from "@/lib/commerce/stripe";
import { traiterEnvois } from "@/lib/commerce/emails";

/**
 * Page de succès. L'identifiant de session Stripe, long et aléatoire, n'est
 * connu que du payeur. On interroge Stripe : le client n'attend pas le webhook.
 */
export const GET = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("session_id") ?? "";
  if (!/^cs_[a-zA-Z0-9_]{10,200}$/.test(id)) throw new ErreurMetier(400, "Référence de paiement invalide.");
  let c = await un<Commande>(`select * from commerce.commandes where stripe_session_id=$1`, [id]);
  if (!c) throw new ErreurMetier(404, "Commande introuvable.");
  if (c.etat === "attente_paiement") {
    const s = await stripe().checkout.sessions.retrieve(id);
    if (s.payment_status === "paid") {
      await transaction((tx) => confirmerPaiement(tx, s));
      after(() => traiterEnvois().catch(() => {}));
      c = (await un<Commande>(`select * from commerce.commandes where stripe_session_id=$1`, [id]))!;
    }
  }
  const lignes = await lireLignes(c.id);
  return NextResponse.json({
    numero: c.numero,
    payee: !!c.paye_le,
    etat: c.etat,
    email: c.email,
    total: c.total,
    suivi: lienSuivi(c.id),
    lignes: lignes.map((l) => ({ offre: l.offre, libelle: l.libelle, quantite: l.quantite, prixUnitaire: l.prix_unitaire, configurationId: l.configuration_id })),
  });
});
