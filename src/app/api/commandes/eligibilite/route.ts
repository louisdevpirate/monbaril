import { NextResponse, after } from "next/server";
import { lireJson, route } from "@/lib/commerce/http";
import { traiterEnvois } from "@/lib/commerce/emails";
import { verifierEligibilite } from "@/lib/offre/territoire";

export const POST = route(async (req: Request) => {
  const b = (await lireJson(req, 2_000)) as { mode?: string; codePostal?: string; commune?: string };
  // Chaque visite de la page commande offre une reprise aux e-mails en attente.
  after(() => traiterEnvois(3).catch(() => {}));
  return NextResponse.json(
    verifierEligibilite(b.mode === "livraison" ? "livraison" : "retrait", String(b.codePostal ?? ""), String(b.commune ?? ""))
  );
});
