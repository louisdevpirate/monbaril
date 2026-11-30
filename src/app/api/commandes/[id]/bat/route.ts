import { transaction } from "@/lib/commerce/db";
import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { empreinteDossier, lireCommande, lireLignes } from "@/lib/commerce/commandes";
import { enFlux } from "@/lib/commerce/fichiers";
import { jetonValide } from "@/lib/commerce/jetons";
import { dossierPdf } from "@/lib/commerce/pdf";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Le bon à tirer que le client approuve : mêmes planches cotées que l'atelier. */
export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Bon à tirer introuvable.");
  const c = await lireCommande(id);
  if (!c?.paye_le) throw new ErreurMetier(404, "Bon à tirer introuvable.");
  const version = await transaction((tx) => empreinteDossier(tx, id));
  return new Response(enFlux(await dossierPdf(c, await lireLignes(id), version, true)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${c.numero}-bon-a-tirer.pdf"` },
  });
});
