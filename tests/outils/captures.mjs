// Captures du parcours d'achat, de l'atelier et de la gestion, ordinateur et mobile.
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import Stripe from "stripe";
import { chromium } from "@playwright/test";
import { ADMIN, DATABASE_URL, PORTS, RACINE, SECRET, WEBHOOK, cookieSupabase, demarrerPostgres, demarrerStripe, demarrerSupabase, demarrerWeb } from "./environnement.mjs";
const sortie = path.join(RACINE, "docs/mission/preuves/parcours");
mkdirSync(sortie, { recursive: true });
const fin = [await demarrerStripe(), await demarrerSupabase(), await demarrerPostgres()];
const web = await demarrerWeb();
fin.push(web.arreter);
process.on("exit", () => fin.forEach((f) => f()));
const W = `http://127.0.0.1:${PORTS.web}`;
const j = (p, id) => createHmac("sha256", SECRET).update(`${p}:${id}${p.startsWith("atelier") ? ":1" : ""}`).digest("base64url").slice(0, 32);
const post = async (u, b) => (await fetch(W + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) })).json();
const k = await post("/api/configurations", { configuration: { version: 1, offre: "monochrome", ral: "RAL 5015", finition: "mat", visuels: [] }, fichiers: [] });
const r = await post("/api/commandes", { cleIdempotence: randomUUID(), lignes: [{ configurationId: k.id, quantite: 2 }], client: { nom: "Camille Essai", email: "camille@exemple.test", telephone: "0600000000" }, remise: { mode: "retrait", codePostal: "21000", commune: "Dijon", adresse: "1 rue de l'Essai" }, consentements: { cgv: true, configuration: true, personnalise: false } });
const db = new pg.Client({ connectionString: DATABASE_URL }); await db.connect();
const c = (await db.query("select * from commerce.commandes where numero=$1", [r.numero])).rows[0];
const s = await (await fetch(`http://127.0.0.1:${PORTS.stripe}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=pi_x`)).json();
const corps = JSON.stringify({ id: "evt_c", object: "event", type: "checkout.session.completed", data: { object: s } });
await fetch(`${W}/api/stripe/webhook`, { method: "POST", body: corps, headers: { "stripe-signature": new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload: corps, secret: WEBHOOK }) } });
await post("/api/aide", { nom: "Camille", email: "camille@exemple.test", categorie: "defaut", commande: r.numero, message: "Une rayure sur la bande basse." });
await post("/api/pro", { company: "Bar Essai", name: "Alex", email: "a@exemple.test", sector: "restauration", quantity: 60 });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
const pages = [["panier", "/cart"], ["commande", "/commande"], ["succes", `/success?session_id=${c.stripe_session_id}`], ["suivi", `/suivi/${c.id}?j=${j("suivi", c.id)}`], ["aide", "/aide"], ["atelier-file", `/atelier?j=${j("atelier-file", "file")}`], ["atelier", `/atelier/${c.id}?j=${j("atelier", c.id)}`], ["gestion", "/admin/ventes"], ...(process.argv.includes("--vitrine") ? [["accueil", "/"], ["configurateur", "/configurateur"], ["custom", "/custom"], ["signature", "/signature"], ["pro", "/pro"], ["offres", "/categories"], ["produit", "/products/baril-monochrome"]] : [])];
for (const [nom, vp] of [["ordi", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, locale: "fr-FR", reducedMotion: "reduce" });
  const [n, v] = cookieSupabase(ADMIN).split("=");
  await ctx.addCookies([{ name: n, value: v, url: W }]);
  await ctx.addInitScript((k) => localStorage.setItem("monbaril:panier:v2", JSON.stringify([{ id: `cfg::${k.id}`, configurationId: k.id, offre: "monochrome", name: "Baril Monochrome", options: k.libelle, image: k.apercuUrl, price: 329, quantity: 2 }])), k);
  for (const [p, u] of pages) {
    const pg_ = await ctx.newPage();
    const err = [];
    pg_.on("pageerror", (e) => err.push(e.message));
    pg_.on("console", (m) => m.type() === "error" && !/54330|favicon/.test(m.text()) && err.push(m.text().slice(0, 160)));
    await pg_.goto(W + u, { waitUntil: "load" });
    await pg_.waitForTimeout(p === "configurateur" || p === "produit" ? 5000 : 1200);
    const d = await pg_.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await pg_.screenshot({ path: path.join(sortie, `${p}-${nom}.jpg`), type: "jpeg", quality: 60, fullPage: !["configurateur"].includes(p) });
    if (d > 0 || err.length) console.log(`${p} ${nom} débordement=${d}`, err.slice(0, 3));
    await pg_.close();
  }
}
await b.close();
await db.end();
process.exit(0);
