import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { lireCommande, lireLignes } from "@/lib/commerce/commandes";
import { jetonValide } from "@/lib/commerce/jetons";
import { facturePdf } from "@/lib/commerce/pdf";

export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Facture introuvable.");
  const c = await lireCommande(id);
  if (!c?.paye_le || !c.facture_numero) throw new ErreurMetier(404, "La facture est disponible après paiement.");
  const pdf = await facturePdf(c, await lireLignes(id));
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${c.facture_numero}.pdf"` },
  });
});
