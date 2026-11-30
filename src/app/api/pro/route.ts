import { NextResponse, after } from "next/server";
import { limiter, limiterDestinataire, lireJson, route } from "@/lib/commerce/http";
import { creerDevis } from "@/lib/commerce/devis";
import { traiterEnvois } from "@/lib/commerce/emails";

export const POST = route(async (req: Request) => {
  await limiter(req, "devis", 8, 3600);
  const b = (await lireJson(req, 20_000)) as { email?: unknown } | null;
  await limiterDestinataire(b?.email);
  const r = await creerDevis(b);
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json(r, { status: 201 });
});
