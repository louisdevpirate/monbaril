import { NextResponse, after } from "next/server";
import { limiter, limiterDestinataire, lireJson, route } from "@/lib/commerce/http";
import { ouvrirTicket } from "@/lib/commerce/sav";
import { traiterEnvois } from "@/lib/commerce/emails";

const CATEGORIE: Record<string, string> = { question: "produit", commande: "autre", livraison: "autre", retour: "annulation", autre: "autre" };

/** Le formulaire de contact ouvre une demande suivie, comme la page Aide. */
export const POST = route(async (req: Request) => {
  await limiter(req, "aide", 10, 3600);
  const b = (await lireJson(req, 20_000)) as Record<string, unknown>;
  await limiterDestinataire(b.email, 30);
  const r = await ouvrirTicket({ nom: b.name, email: b.email, categorie: CATEGORIE[String(b.subject)] ?? "autre", message: b.message, site: b.site, ouvertLe: b.ouvertLe });
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ ok: true, numero: r.numero });
});
