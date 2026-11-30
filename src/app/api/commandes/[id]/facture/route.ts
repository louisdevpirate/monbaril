import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { lireFactures } from "@/lib/commerce/commandes";
import { jetonValide } from "@/lib/commerce/jetons";
import { facturePdf } from "@/lib/commerce/pdf";

export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const u = new URL(req.url).searchParams;
  if (!UUID.test(id) || !jetonValide("suivi", id, u.get("j"))) throw new ErreurMetier(404, "Facture introuvable.");
  const l = await lireFactures(id);
  const f = u.get("n") ? l.find((x) => x.numero === u.get("n")) : l.find((x) => x.type === "facture");
  if (!f) throw new ErreurMetier(404, "La facture est disponible après paiement.");
  return new Response(new Uint8Array(await facturePdf(f.donnees)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${f.numero}.pdf"` },
  });
});
