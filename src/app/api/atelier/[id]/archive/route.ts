import { transaction } from "@/lib/commerce/db";
import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { empreinteDossier, lireCommande, lireLignes } from "@/lib/commerce/commandes";
import { lireFichier } from "@/lib/commerce/fichiers";
import { jetonValide } from "@/lib/commerce/jetons";
import { dossierPdf } from "@/lib/commerce/pdf";
import { zip } from "@/lib/commerce/zip";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Tout ce qu'il faut pour fabriquer : PDF, visuels d'origine, données brutes. */
export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("atelier", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Dossier introuvable.");
  const c = await lireCommande(id);
  if (!c) throw new ErreurMetier(404, "Dossier introuvable.");
  const version = await transaction((tx) => empreinteDossier(tx, id));
  const lignes = await lireLignes(id);
  const contenu = [{ nom: `${c.numero}-dossier.pdf`, contenu: await dossierPdf(c, lignes, version) }];
  for (const [i, l] of lignes.entries()) {
    contenu.push({ nom: `article-${i + 1}/configuration.json`, contenu: Buffer.from(JSON.stringify({ quantite: l.quantite, ...l.donnees }, null, 2)) });
    for (const v of l.donnees.visuels) {
      const f = await lireFichier(v.fichierId);
      if (f) contenu.push({ nom: `article-${i + 1}/visuel-${v.zone}.${f.mime.split("/")[1]}`, contenu: f.contenu });
    }
  }
  return new Response(new Uint8Array(zip(contenu)), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${c.numero}-${version}.zip"` },
  });
});
