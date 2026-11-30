import { NextResponse, after } from "next/server";
import { z } from "zod";
import { transaction } from "@/lib/commerce/db";
import { ErreurMetier, UUID, limiter, lireJson, route } from "@/lib/commerce/http";
import { consigner, transiter, verrouiller } from "@/lib/commerce/commandes";
import { jetonValide, lienAtelier } from "@/lib/commerce/jetons";
import { emailAtelier, emailGestion, mettreEnFile, traiterEnvois } from "@/lib/commerce/emails";

/** Le client approuve son bon à tirer, demande un changement ou répond à une question. */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("suivi", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Commande introuvable.");
  await limiter(req, "reponse", 20, 3600);
  const d = z
    .object({ action: z.enum(["approuver", "corriger", "repondre"]), message: z.string().trim().max(2000).default("") })
    .safeParse(await lireJson(req, 10_000));
  if (!d.success) throw new ErreurMetier(422, "Réponse invalide.");
  const { action, message } = d.data;
  if (action !== "approuver" && message.length < 3) throw new ErreurMetier(422, "Précisez votre réponse.");
  await transaction(async (tx) => {
    const c = await verrouiller(tx, id);
    if (action === "approuver") {
      if (!c.bat_envoye_le) throw new ErreurMetier(409, "Aucun bon à tirer ne vous attend pour l'instant.");
      await transiter(tx, c, "prete_fabrication", "client", { bat: "approuvé" }, { bat_approuve_le: new Date() });
      await mettreEnFile(tx, {
        cle: `${id}:bat-ok:${c.bat_envoye_le.getTime()}`,
        destinataire: emailAtelier(),
        sujet: `[Fabrication] ${c.numero} — bon à tirer approuvé`,
        titre: "Bon à tirer approuvé : fabrication possible",
        paragraphes: ["Le client a validé. Le dossier en ligne fait foi."],
        lien: { libelle: "Ouvrir le dossier", url: lienAtelier(id) },
        commandeId: id,
      });
      return;
    }
    if (!["attente_validation_graphique", "informations_manquantes"].includes(c.etat)) {
      throw new ErreurMetier(409, "Cette commande n'attend pas de réponse. Ouvrez une demande d'aide.");
    }
    await consigner(tx, id, "reponse_client", "client", { action, message });
    if (c.etat === "attente_validation_graphique") await transiter(tx, c, "informations_manquantes", "client", {});
    const n = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1`, [id])).rows[0].n;
    await mettreEnFile(tx, {
      cle: `${id}:rep:${n}`,
      destinataire: emailGestion(),
      sujet: `[À traiter] ${c.numero} — réponse du client`,
      titre: action === "corriger" ? "Correction demandée avant fabrication" : "Le client a répondu",
      paragraphes: [message],
      lien: { libelle: "Ouvrir le dossier", url: lienAtelier(id) },
      repondreA: c.email,
      commandeId: id,
    });
  });
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ ok: true });
});
