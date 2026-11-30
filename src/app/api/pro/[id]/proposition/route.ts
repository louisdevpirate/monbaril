import { ErreurMetier, UUID, route } from "@/lib/commerce/http";
import { jetonValide } from "@/lib/commerce/jetons";
import { lireDevis } from "@/lib/commerce/devis";
import { propositionPdf } from "@/lib/commerce/pdf";

export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("devis", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Proposition introuvable.");
  const v = await lireDevis(id);
  if (!v) throw new ErreurMetier(404, "Proposition introuvable.");
  return new Response(new Uint8Array(await propositionPdf(v)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${v.numero}.pdf"` },
  });
});
