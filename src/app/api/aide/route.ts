import { NextResponse, after } from "next/server";
import { limiter, lireJson, route } from "@/lib/commerce/http";
import { ouvrirTicket } from "@/lib/commerce/sav";
import { traiterEnvois } from "@/lib/commerce/emails";

export const POST = route(async (req: Request) => {
  await limiter(req, "aide", 10, 3600);
  const r = await ouvrirTicket(await lireJson(req, 20_000));
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json(r, { status: 201 });
});
