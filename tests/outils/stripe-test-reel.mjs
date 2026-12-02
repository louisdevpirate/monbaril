// Parcours complet avec le VRAI Stripe en mode test : session, page hébergée,
// carte de test publiée, retour, confirmation. Refuse toute clé réelle.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { chromium } from "@playwright/test";
import { DATABASE_URL, ENV, PORTS, RACINE, demarrerPostgres, demarrerSupabase, demarrerWeb } from "./environnement.mjs";

const cle = /^STRIPE_SECRET_KEY=["']?([^"'\s]+)/m.exec(readFileSync(path.join(RACINE, ".env.local"), "utf8"))?.[1];
assert.ok(cle?.startsWith("sk_test_"), "clé de test requise");
ENV.STRIPE_SECRET_KEY = cle;
delete ENV.STRIPE_BOUCHON_PORT;
const fin = [await demarrerSupabase(), await demarrerPostgres()];
const web = await demarrerWeb();
fin.push(web.arreter);
process.on("exit", () => fin.forEach((f) => f()));
const W = `http://127.0.0.1:${PORTS.web}`;
const post = async (u, b) => { const r = await fetch(W + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); return [r.status, await r.json()]; };
const [s1, k] = await post("/api/configurations", { configuration: { version: 1, offre: "monochrome", ral: "RAL 2008", finition: "mat", visuels: [] }, fichiers: [] });
assert.equal(s1, 201);
const [s2, c] = await post("/api/commandes", { cleIdempotence: randomUUID(), lignes: [{ configurationId: k.id, quantite: 1 }], client: { nom: "Essai Recette", email: "essai@example.com", telephone: "0600000000" }, remise: { mode: "retrait", codePostal: "21000", commune: "Dijon", adresse: "1 rue de l'Essai" }, consentements: { cgv: true, configuration: true, personnalise: false } });
assert.equal(s2, 201, JSON.stringify(c) + web.journal());
assert.match(c.url, /^https:\/\/checkout\.stripe\.com\//);
console.log("session Stripe test créée", c.numero);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ locale: "fr-FR", viewport: { width: 1200, height: 900 } });
await p.goto(c.url);
await p.waitForTimeout(12000);
// Stripe place le champ carte tantôt dans la page, tantôt dans un cadre.
const trouver = async (motif) => {
  for (const f of p.frames()) {
    const l = f.getByPlaceholder(motif);
    for (let i = 0; i < (await l.count()); i++) if (await l.nth(i).isVisible()) return l.nth(i);
  }
  throw new Error(`champ introuvable : ${motif}`);
};
await (await trouver(/Numéro de carte|1234/)).fill("4242424242424242");
await (await trouver(/MM \/ A/)).fill("12 / 34");
await (await trouver(/Code de sécurité|CVC/)).fill("123");
await (await trouver(/Prénom et nom/)).fill("Essai Recette");
const bouton = async () => {
  for (const f of p.frames()) {
    const l = f.locator("button, [role=button]");
    for (let i = 0; i < (await l.count()); i++) {
      const t = (await l.nth(i).innerText().catch(() => "")).trim();
      const b = await l.nth(i).boundingBox().catch(() => null);
      if (/^Payer/.test(t) && !/link|pay$/i.test(t) && b && b.y > 400) return l.nth(i);
    }
  }
  throw new Error("bouton introuvable");
};
await (await bouton()).click();
await p.waitForURL(/\/success/, { timeout: 60000 }).catch(async (e) => { await p.screenshot({ path: "/tmp/mb-stripe.png" }); throw e; });
await p.getByText("Merci. C'est confirmé.").waitFor({ timeout: 30000 });
await p.screenshot({ path: path.join(RACINE, "docs/mission/preuves/stripe-test-succes.jpg"), type: "jpeg", quality: 70 });
const db = new pg.Client({ connectionString: DATABASE_URL });
await db.connect();
const r = (await db.query("select etat, total, facture_numero from commerce.commandes where numero=$1", [c.numero])).rows[0];
assert.equal(r.etat, "prete_fabrication");
console.log("payée pour de vrai en mode test :", r);
await db.end();
await b.close();
process.exit(0);
