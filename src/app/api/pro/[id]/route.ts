import { NextResponse, after } from "next/server";
import { ErreurMetier, UUID, limiter, lireJson, route } from "@/lib/commerce/http";
import { jetonValide } from "@/lib/commerce/jetons";
import { completerDevis } from "@/lib/commerce/devis";
import { traiterEnvois } from "@/lib/commerce/emails";

/**
 * Seconde étape du formulaire Entreprise. Le jeton est celui de la
 * proposition : seule la personne qui a créé la demande le connaît.
 */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  await limiter(req, "devis-complement", 10, 3600);
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("devis", id, new URL(req.url).searchParams.get("j"))) {
    throw new ErreurMetier(404, "Demande introuvable.");
  }
  const r = await completerDevis(id, await lireJson(req, 20_000));
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json(r);
});
