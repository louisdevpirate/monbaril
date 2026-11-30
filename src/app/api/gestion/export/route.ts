import { q } from "@/lib/commerce/db";
import { exigerAdmin } from "@/lib/commerce/admin";
import { route } from "@/lib/commerce/http";

/** Neutralise les formules : un nom commençant par « = » ne s'exécute pas dans un tableur. */
const cellule = (v: unknown) => {
  const t = v instanceof Date ? v.toISOString() : String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
};

export const GET = route(async () => {
  await exigerAdmin();
  const l = await q(
    `select c.numero, c.etat, c.cree_le, c.paye_le, c.remise_le, c.nom, c.email, c.code_postal, c.commune,
       string_agg(l.offre || ' x' || l.quantite || ' ' || l.libelle, ' | ') articles, sum(l.quantite) barils,
       c.total/100.0 total_eur, c.montant_rembourse/100.0 rembourse_eur, c.facture_numero
     from commerce.commandes c join commerce.lignes l on l.commande_id=c.id group by c.id order by c.cree_le desc`
  );
  const cols = l[0] ? Object.keys(l[0]) : ["vide"];
  const csv = [cols.join(";"), ...l.map((r) => cols.map((k) => cellule(r[k])).join(";"))].join("\r\n");
  return new Response("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="monbaril-commandes.csv"` },
  });
});
