import { NextResponse, after } from "next/server";
import { z } from "zod";
import { ErreurMetier, UUID, limiter, lireJson, route } from "@/lib/commerce/http";
import { seRetracter } from "@/lib/commerce/commandes";
import { jetonValide } from "@/lib/commerce/jetons";
import { traiterEnvois } from "@/lib/commerce/emails";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Commande introuvable.");
  await limiter(req, "retractation", 10, 3600);
  const d = z.object({ confirmation: z.literal(true), message: z.string().trim().max(1000).default("") }).safeParse(await lireJson(req, 5_000));
  if (!d.success) throw new ErreurMetier(422, "Confirmez votre rétractation.");
  const r = await seRetracter(id, d.data.message);
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ ok: true, ...r });
});
