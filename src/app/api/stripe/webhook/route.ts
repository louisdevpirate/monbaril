import { NextResponse, after } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/commerce/stripe";
import { traiterEvenement } from "@/lib/commerce/webhook";
import { traiterEnvois } from "@/lib/commerce/emails";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[webhook] STRIPE_WEBHOOK_SECRET manquant");
    return NextResponse.json({ erreur: "Webhook non configuré" }, { status: 503 });
  }
  const corps = await req.text();
  let e: Stripe.Event;
  try {
    e = stripe().webhooks.constructEvent(corps, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ erreur: "Signature invalide" }, { status: 400 });
  }
  try {
    const r = await traiterEvenement(e);
    after(() => traiterEnvois().catch(() => {}));
    return NextResponse.json({ recu: true, ...r });
  } catch (x) {
    // 500 : Stripe rejouera. Rien n'a été enregistré, la transaction est annulée.
    console.error("[webhook]", e.id, e.type, x instanceof Error ? x.message : x);
    return NextResponse.json({ erreur: "Traitement impossible" }, { status: 500 });
  }
}
