import { NextResponse, after } from "next/server";
import { z } from "zod";
import { transaction } from "@/lib/commerce/db";
import { lireJson, limiter, limiterDestinataire, route } from "@/lib/commerce/http";
import { mettreEnFile, traiterEnvois } from "@/lib/commerce/emails";
import { lienSuivi } from "@/lib/commerce/jetons";

/** Renvoie le lien de suivi par e-mail. Même réponse que la commande existe ou non. */
export const POST = route(async (req: Request) => {
  await limiter(req, "lien", 6, 3600);
  const d = z
    .object({ numero: z.string().trim().max(40), email: z.string().trim().toLowerCase().email().max(254) })
    .safeParse(await lireJson(req, 2_000));
  if (d.success) {
    await limiterDestinataire(d.data.email);
    await transaction(async (tx) => {
      const c = (
        await tx.query<{ id: string; numero: string; email: string }>(
          `select id, numero, email from commerce.commandes where upper(numero)=upper($1) and lower(email)=$2`,
          [d.data.numero, d.data.email]
        )
      ).rows[0];
      if (!c) return;
      await mettreEnFile(tx, {
        cle: `${c.id}:lien:${new Date().toISOString().slice(0, 13)}`,
        destinataire: c.email,
        sujet: `${c.numero} — votre lien de suivi`,
        titre: "Votre lien de suivi",
        paragraphes: ["Voici l'accès à votre commande. Ne le transmettez à personne."],
        lien: { libelle: "Suivre ma commande", url: lienSuivi(c.id) },
        commandeId: c.id,
      });
    });
    after(() => traiterEnvois().catch(() => {}));
  }
  return NextResponse.json({ ok: true });
});
