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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".18" stop-color="#000" stop-opacity=".1"/><stop offset=".36" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient><radialGradient id="o"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="#f5f0ea"/><ellipse cx="150" cy="262" rx="112" ry="16" fill="url(#o)"/><g id="c"><path d="M71 44v206c0 7 35 13 79 13s79-6 79-13V44z" fill="${hex}"/><path d="M71 44v206c0 7 35 13 79 13s79-6 79-13V44z" fill="url(#g)"/></g><g fill="${hex}"><path d="M69 110c0 6 36 12 81 12s81-6 81-12v8c0 7-36 13-81 13s-81-6-81-13zM69 178c0 6 36 12 81 12s81-6 81-12v8c0 7-36 13-81 13s-81-6-81-13z"/></g><g fill="url(#g)"><path d="M69 110c0 6 36 12 81 12s81-6 81-12v8c0 7-36 13-81 13s-81-6-81-13zM69 178c0 6 36 12 81 12s81-6 81-12v8c0 7-36 13-81 13s-81-6-81-13z"/></g><g fill="none" stroke="#000" stroke-opacity=".22"><path d="M69 119c0 7 36 13 81 13s81-6 81-13M69 187c0 7 36 13 81 13s81-6 81-13"/></g><ellipse cx="150" cy="44" rx="81" ry="11" fill="${hex}"/><ellipse cx="150" cy="44" rx="81" ry="11" fill="#000" opacity=".16"/><ellipse cx="150" cy="44" rx="75" ry="9" fill="${hex}"/></svg>`;
  return reponseImage(Buffer.from(svg), "image/svg+xml");
});
