import { NextResponse, after } from "next/server";
import { z } from "zod";
import { ErreurMetier, UUID, limiter, lireJson, route } from "@/lib/commerce/http";
import { jetonValide } from "@/lib/commerce/jetons";
import { repondreTicket } from "@/lib/commerce/sav";
import { traiterEnvois } from "@/lib/commerce/emails";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("ticket", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Demande introuvable.");
  await limiter(req, "aide", 20, 3600);
  const d = z.object({ message: z.string().max(4000).default(""), cloturer: z.boolean().default(false) }).safeParse(await lireJson(req, 10_000));
  if (!d.success) throw new ErreurMetier(422, "Message invalide.");
  const t = await repondreTicket(id, "client", d.data.message, d.data.cloturer);
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ etat: t.etat });
});
