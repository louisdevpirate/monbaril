import { NextResponse, after } from "next/server";
import { z } from "zod";
import { ErreurMetier, UUID, limiter, lireJson, route } from "@/lib/commerce/http";
import { modifierLigne } from "@/lib/commerce/commandes";
import { jetonValide } from "@/lib/commerce/jetons";
import { traiterEnvois } from "@/lib/commerce/emails";
import { FINITIONS } from "@/lib/offre/produit";

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Commande introuvable.");
  await limiter(req, "modifier", 20, 3600);
  const d = z
    .object({ ligneId: z.string().uuid(), ral: z.string().regex(/^RAL \d{4}$/), finition: z.enum(FINITIONS) })
    .safeParse(await lireJson(req, 2_000));
  if (!d.success) throw new ErreurMetier(422, "Choix invalide.");
  const r = await modifierLigne(id, d.data.ligneId, d.data, "client");
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ ok: true, inchange: r.inchange });
});
