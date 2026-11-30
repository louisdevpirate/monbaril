import { NextResponse, after } from "next/server";
import { z } from "zod";
import { transaction } from "@/lib/commerce/db";
import { ErreurMetier, UUID, lireJson, route } from "@/lib/commerce/http";
import { consigner, empreinteDossier, envoyerBat, transiter, verrouiller } from "@/lib/commerce/commandes";
import { CONTROLES, ETATS, transitionPermise } from "@/lib/commerce/etats";
import { jetonValide } from "@/lib/commerce/jetons";
import { signaler } from "@/lib/commerce/incidents";
import { traiterEnvois } from "@/lib/commerce/emails";

const schema = z.object({
  action: z.enum(["etat", "bat"]),
  vers: z.enum(ETATS).optional(),
  operateur: z.string().trim().min(2, "Indiquez votre nom : il est inscrit au journal.").max(60),
  message: z.string().trim().max(1500).default(""),
  version: z.string().max(20).default(""),
  controles: z.array(z.string()).default([]),
});

/** L'atelier déclare ce qu'il a réellement fait, sous son nom. */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!UUID.test(id) || !jetonValide("atelier", id, new URL(req.url).searchParams.get("j"))) throw new ErreurMetier(404, "Dossier introuvable.");
  const a = schema.safeParse(await lireJson(req, 10_000));
  if (!a.success) throw new ErreurMetier(422, a.error.issues[0].message);
  const d = a.data;
  const r = await transaction(async (tx) => {
    const c = await verrouiller(tx, id);
    const version = await empreinteDossier(tx, id);
    if (d.version !== version) {
      throw new ErreurMetier(409, "Le client a modifié sa commande depuis l'ouverture de cette page. Rechargez le dossier.", { code: "version" });
    }
    const details = { operateur: d.operateur, message: d.message };
    if (d.action === "bat") {
      await envoyerBat(tx, c, "atelier", d.message);
      await consigner(tx, id, "bat_operateur", "atelier", details);
      return c.etat;
    }
    if (!d.vers || !transitionPermise(c.etat, d.vers, "atelier")) throw new ErreurMetier(409, "Cette étape n'est pas possible maintenant.");
    if (d.vers === "prete_remise") {
      const manque = CONTROLES.filter(([k]) => !d.controles.includes(k));
      if (manque.length) throw new ErreurMetier(422, `Contrôle incomplet : ${manque.map(([, l]) => l).join(" ; ")}.`);
    }
    if (["incident", "informations_manquantes"].includes(d.vers) && d.message.length < 5) {
      throw new ErreurMetier(422, "Expliquez la situation en une phrase.");
    }
    const maj = await transiter(
      tx, c, d.vers, "atelier",
      { ...details, ...(d.vers === "prete_remise" ? { controles: d.controles } : {}), version },
      d.vers === "remise" ? { remise_le: new Date() } : {}
    );
    if (d.vers === "incident") {
      const n = (await tx.query<{ n: string }>(`select count(*) n from commerce.evenements where commande_id=$1`, [id])).rows[0].n;
      await signaler(tx, { cle: `atelier:${id}:${n}`, gravite: "critique", titre: `${c.numero} : incident de fabrication`, details, commandeId: id });
    }
    return maj.etat;
  });
  after(() => traiterEnvois().catch(() => {}));
  return NextResponse.json({ etat: r });
});
