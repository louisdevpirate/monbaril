import { NextResponse, after } from "next/server";
import { limiter, limiterDestinataire, lireJson, route } from "@/lib/commerce/http";
import { ouvrirTicket } from "@/lib/commerce/sav";
import { traiterEnvois } from "@/lib/commerce/emails";

export const POST = route(async (req: Request) => {
  await limiter(req, "aide", 10, 3600);
  const b = (await lireJson(req, 20_000)) as { email?: unknown } | null;
  await limiterDestinataire(b?.email, 30);
  const r = await ouvrirTicket(b);
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json(r, { status: 201 });
});
