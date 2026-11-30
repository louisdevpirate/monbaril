import { NextResponse } from "next/server";
import { ErreurMetier, UUID, limiter, route } from "@/lib/commerce/http";
import { ouvrirPaiement } from "@/lib/commerce/commandes";
import { jetonValide } from "@/lib/commerce/jetons";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Commande introuvable.");
  await limiter(req, "paiement", 20, 3600);
  return NextResponse.json({ url: await ouvrirPaiement(id) });
});
