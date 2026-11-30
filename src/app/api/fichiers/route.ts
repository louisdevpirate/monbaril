import { NextResponse } from "next/server";
import { ErreurMetier, limiter, route } from "@/lib/commerce/http";
import { TAILLE_MAX, enregistrerFichier } from "@/lib/commerce/fichiers";

export const runtime = "nodejs";
export const maxDuration = 30;

export const POST = route(async (req: Request) => {
  await limiter(req, "fichiers", 40, 3600);
  if (Number(req.headers.get("content-length") ?? 0) > TAILLE_MAX + 200_000) {
    throw new ErreurMetier(413, "Fichier trop lourd : 4 Mo maximum.");
  }
  const f = (await req.formData().catch(() => null))?.get("fichier");
  if (!(f instanceof File)) throw new ErreurMetier(400, "Aucun fichier reçu.");
  if (f.size > TAILLE_MAX) throw new ErreurMetier(413, "Fichier trop lourd : 4 Mo maximum.");
  // 60 Mo par heure et par réseau : large pour composer, court pour saturer.
  await limiter(req, "octets", 60 * 1024, 3600, Math.ceil(f.size / 1024));
  return NextResponse.json(await enregistrerFichier(Buffer.from(await f.arrayBuffer())), { status: 201 });
});
