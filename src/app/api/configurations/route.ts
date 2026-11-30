import { NextResponse } from "next/server";
import { lireJson, limiter, route } from "@/lib/commerce/http";
import { apercuUrl, creerConfiguration } from "@/lib/commerce/configurations";

export const runtime = "nodejs";

export const POST = route(async (req: Request) => {
  await limiter(req, "configurations", 120, 3600);
  const { ligne, avertissements } = await creerConfiguration(await lireJson(req));
  return NextResponse.json(
    { id: ligne.id, prixUnitaire: ligne.prix_unitaire, libelle: ligne.libelle, offre: ligne.offre, avertissements, apercuUrl: apercuUrl(ligne.id) },
    { status: 201 }
  );
});
