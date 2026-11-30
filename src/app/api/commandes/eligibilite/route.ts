import { NextResponse } from "next/server";
import { lireJson, route } from "@/lib/commerce/http";
import { verifierEligibilite } from "@/lib/offre/territoire";

export const POST = route(async (req: Request) => {
  const b = (await lireJson(req, 2_000)) as { mode?: string; codePostal?: string; commune?: string };
  return NextResponse.json(
    verifierEligibilite(b.mode === "livraison" ? "livraison" : "retrait", String(b.codePostal ?? ""), String(b.commune ?? ""))
  );
});
