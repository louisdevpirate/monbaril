import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { jetonValide } from "@/lib/commerce/jetons";
import { lireFichier, reponseImage } from "@/lib/commerce/fichiers";

export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const j = new URL(req.url).searchParams.get("j");
  if (!UUID.test(id) || !jetonValide("fichier", id, j)) throw new ErreurMetier(404, "Fichier introuvable.");
  const f = await lireFichier(id);
  if (!f) throw new ErreurMetier(404, "Fichier introuvable.");
  return reponseImage(f.contenu, f.mime);
});
