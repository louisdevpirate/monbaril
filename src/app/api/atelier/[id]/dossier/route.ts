import { transaction } from "@/lib/commerce/db";
import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { empreinteDossier, lireCommande, lireLignes } from "@/lib/commerce/commandes";
import { enFlux } from "@/lib/commerce/fichiers";
import { jetonValide } from "@/lib/commerce/jetons";
import { dossierPdf } from "@/lib/commerce/pdf";

export const runtime = "nodejs";
export const maxDuration = 30;

export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("atelier", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Dossier introuvable.");
  const c = await lireCommande(id);
  if (!c) throw new ErreurMetier(404, "Dossier introuvable.");
  const version = await transaction((tx) => empreinteDossier(tx, id));
  const pdf = await dossierPdf(c, await lireLignes(id), version);
  return new Response(enFlux(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${c.numero}-dossier-${version}.pdf"` },
  });
});
