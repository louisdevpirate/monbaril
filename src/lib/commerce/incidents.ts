import "server-only";
import type { Tx } from "./db";
import { emailGestion, mettreEnFile } from "./emails";
import { baseUrl } from "./jetons";

/** Ce qu'un humain doit voir. `critique` déclenche un e-mail immédiat. */
export async function signaler(
  tx: Tx,
  i: {
    cle: string;
    gravite: "info" | "attention" | "critique";
    titre: string;
    details?: Record<string, unknown>;
    commandeId?: string | null;
  }
) {
  const r = await tx.query(
    `insert into commerce.incidents (cle, gravite, titre, details, commande_id) values ($1,$2,$3,$4,$5)
     on conflict (cle) do nothing returning id`,
    [i.cle, i.gravite, i.titre, JSON.stringify(i.details ?? {}), i.commandeId ?? null]
  );
  if (r.rowCount && i.gravite === "critique") {
    await mettreEnFile(tx, {
      cle: `incident:${i.cle}`,
      destinataire: emailGestion(),
      sujet: `[À traiter] ${i.titre}`,
      titre: i.titre,
      paragraphes: ["Cette situation demande une décision humaine."],
      liste: Object.entries(i.details ?? {}).map(([k, v]) => [k, String(v)] as [string, string]),
      lien: { libelle: "Ouvrir la gestion", url: `${baseUrl()}/admin/ventes` },
      commandeId: i.commandeId ?? undefined,
    });
  }
}
