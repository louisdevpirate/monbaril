import { NextResponse, after } from "next/server";
import { lireJson, limiter, route } from "@/lib/commerce/http";
import { creerCommande } from "@/lib/commerce/commandes";
import { traiterEnvois } from "@/lib/commerce/emails";

export const runtime = "nodejs";
export const maxDuration = 30;

export const POST = route(async (req: Request) => {
  await limiter(req, "commandes", 20, 3600);
  const { commande, url } = await creerCommande(await lireJson(req, 50_000));
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ numero: commande.numero, url }, { status: 201 });
});
