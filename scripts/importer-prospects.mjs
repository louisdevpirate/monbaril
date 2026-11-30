// Importe docs/commercial/prospects.csv. Rejouable : n'écrase ni statut ni note.
// DATABASE_URL=… node scripts/importer-prospects.mjs
import { readFileSync } from "node:fs";
import pg from "pg";

function lireCsv(t) {
  const lignes = [];
  let l = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) {
      if (x === '"' && t[i + 1] === '"') (c += '"'), i++;
      else if (x === '"') q = false;
      else c += x;
    } else if (x === '"') q = true;
    else if (x === ";") l.push(c), (c = "");
    else if (x === "\n") l.push(c.replace(/\r$/, "")), lignes.push(l), (l = []), (c = "");
    else c += x;
  }
  if (c || l.length) l.push(c), lignes.push(l);
  return lignes.filter((x) => x.length > 1);
}

const [tete, ...corps] = lireCsv(readFileSync(new URL("../docs/commercial/prospects.csv", import.meta.url), "utf8").replace(/^﻿/, ""));
const i = Object.fromEntries(tete.map((n, k) => [n.trim().replace(/\(.*/, ""), k]));
const col = (l, ...noms) => { for (const n of noms) if (i[n] !== undefined) return l[i[n]]?.trim() || null; return null; };
const url = process.env.DATABASE_URL;
const local = /localhost|127\.0\.0\.1|host=\//.test(url ?? "");
const db = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
await db.connect();
let n = 0;
for (const l of corps) {
  const r = await db.query(
    `insert into commerce.prospects (entreprise, secteur, commune, adresse, site, contact, source, qualification, proposition, score, priorite, prochaine_action)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) on conflict (entreprise, commune) do nothing`,
    [col(l, "entreprise"), col(l, "secteur"), col(l, "commune"), col(l, "adresse"), col(l, "site"), col(l, "contact_pro_public"), col(l, "source_url"), col(l, "raison_qualification"), col(l, "proposition"), parseInt(col(l, "score_sur_10") ?? "") || null, col(l, "priorite"), col(l, "prochaine_action")]
  );
  n += r.rowCount;
}
await db.end();
console.log(`${n} prospect(s) ajouté(s) sur ${corps.length}`);
