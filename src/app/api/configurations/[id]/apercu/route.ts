import { un } from "@/lib/commerce/db";
import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { reponseImage } from "@/lib/commerce/fichiers";
import { findRal } from "@/lib/ral";

/** Aperçu enregistré, ou pastille de la teinte si la 3D n'était pas disponible. */
export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id)) throw new ErreurMetier(404, "Aperçu introuvable.");
  const r = await un<{ apercu: Buffer | null; ral: string }>(
    `select apercu, donnees->>'ral' ral from commerce.configurations where id=$1`,
    [id]
  );
  if (!r) throw new ErreurMetier(404, "Aperçu introuvable.");
  if (r.apercu) return reponseImage(r.apercu, "image/jpeg");
  const hex = findRal(r.ral)?.hex ?? "#cccccc";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#f5f0ea"/><rect x="85" y="50" width="130" height="200" rx="8" fill="${hex}"/><g fill="#000" opacity=".16"><rect x="81" y="112" width="138" height="6" rx="3"/><rect x="81" y="180" width="138" height="6" rx="3"/></g></svg>`;
  return reponseImage(Buffer.from(svg), "image/svg+xml");
});
