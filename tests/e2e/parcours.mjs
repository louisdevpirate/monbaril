// Parcours d'achat réel dans Chrome, ordinateur et mobile : configurateur 3D,
// import, pose, panier, zone, paiement (Stripe simulé), suivi, modification,
// atelier jusqu'à la remise. Site compilé, CSP de production.
import assert from "node:assert/strict";
import { mkdirSync, rmSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";
import { chromium, devices } from "@playwright/test";
import { DATABASE_URL, EMAILS, PORTS, RACINE, demarrerPostgres, demarrerStripe, demarrerSupabase, demarrerWeb } from "../outils/environnement.mjs";

const W = `http://127.0.0.1:${PORTS.web}`;
const sortie = path.join(RACINE, "docs/mission/preuves/e2e");
mkdirSync(sortie, { recursive: true });
rmSync(EMAILS, { recursive: true, force: true });
mkdirSync(EMAILS, { recursive: true });
const fin = [await demarrerStripe(), await demarrerSupabase(), await demarrerPostgres()];
const web = await demarrerWeb();
fin.push(web.arreter);
process.on("exit", () => fin.forEach((f) => f()));
const db = new pg.Client({ connectionString: DATABASE_URL });
await db.connect();
const logo = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="900"><circle cx="450" cy="450" r="300" fill="#f5f0ea"/><rect x="900" y="250" width="1300" height="150" fill="#f5f0ea"/><rect x="900" y="500" width="900" height="120" fill="#f97316"/></svg>`)).png().toBuffer();
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });

for (const [nom, ctxo, custom] of [["ordinateur", { viewport: { width: 1440, height: 900 } }, true], ["mobile", { ...devices["iPhone 14"], defaultBrowserType: undefined }, false]]) {
  const ctx = await b.newContext({ ...ctxo, locale: "fr-FR" });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  p.on("console", (m) => m.type() === "error" && /Content Security|THREE|WebGL/.test(m.text()) && erreurs.push(m.text().slice(0, 200)));
  const photo = (n) => p.screenshot({ path: path.join(sortie, `${nom}-${n}.jpg`), type: "jpeg", quality: 65 });
  const clic = async (motif) => { const l = p.getByRole("button", { name: motif }).filter({ visible: true }).first(); await l.scrollIntoViewIfNeeded(); await l.click(); };
  await p.goto(`${W}/configurateur?offre=${custom ? "custom" : "monochrome"}&ral=RAL%206005&finition=mat`);
  await p.locator("canvas").first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(4000);
  await photo("1-configurateur");
  if (custom) {
    await p.locator("input[type=file]").first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
    await p.waitForTimeout(4000);
    await p.getByRole("checkbox").last().check();
    await photo("2-visuel");
  }
  await clic(/Vérifier et commander|Vérifier/);
  await p.waitForTimeout(2500);
  await photo("3-recapitulatif");
  await clic(/Ajouter au panier|Valider/);
  await p.waitForFunction(() => (localStorage.getItem("monbaril:panier:v2") ?? "").includes("cfg::"), null, { timeout: 20000 });
  await p.goto(`${W}/cart`);
  await p.getByText("Votre panier").waitFor();
  await p.waitForTimeout(800);
  await photo("4-panier");
  await p.getByRole("link", { name: /Commander/ }).first().click();
  await p.waitForURL(/\/commande/);
  await p.getByLabel("Code postal").fill("75011");
  await p.getByText(/uniquement autour de Dijon/).waitFor();
  await photo("5-hors-zone");
  await p.getByLabel("Code postal").fill("21000");
  await p.getByText("Retrait gratuit.").waitFor();
  await p.getByLabel("Commune").fill("Dijon");
  await p.getByLabel("Adresse", { exact: true }).fill("1 rue de l'Essai");
  await p.getByLabel("Nom et prénom").fill("Camille Essai");
  await p.getByLabel("E-mail").fill(`camille-${nom}@exemple.test`);
  await p.getByLabel("Téléphone").fill("0600000000");
  for (const c of await p.getByRole("checkbox").all()) await c.check();
  await photo("6-commande");
  await p.getByRole("button", { name: /obligation de paiement/ }).click();
  await p.waitForURL(/\/pay\//);
  // Retour arrière : la même commande est reprise, pas une seconde.
  await p.goto(`${W}/commande`);
  const lignes = (await db.query("select * from commerce.commandes where email=$1", [`camille-${nom}@exemple.test`])).rows;
  assert.equal(lignes.length, 1);
  const c = lignes[0];
  assert.equal(c.total, custom ? 39900 : 32900);
  await fetch(`http://127.0.0.1:${PORTS.stripe}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=pi_${nom}`);
  await p.goto(`${W}/success?session_id=${c.stripe_session_id}`);
  await p.getByText("Merci. C'est confirmé.").waitFor();
  await p.waitForTimeout(1200);
  await photo("7-succes");
  assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem("monbaril:panier:v2") ?? "[]")).length, 0);
  await p.getByRole("link", { name: "Suivre ma commande" }).last().click();
  await p.waitForURL(/\/suivi\//);
  await p.waitForTimeout(800);
  await photo("8-suivi");
  await clic(/Changer la teinte/);
  await p.getByLabel("Teinte").selectOption("RAL 5015");
  await clic(/sans supplément/);
  await p.getByText(/RAL 5015/).first().waitFor();
  const lien = readdirSync(EMAILS).filter((f) => f.endsWith(".txt")).map((f) => readFileSync(path.join(EMAILS, f), "utf8")).find((t) => t.includes(`[Fabrication] ${c.numero}`)).match(/http\S+\/atelier\/\S+/)[0];
  await p.goto(lien);
  await p.getByLabel("Votre nom").fill("Sacha Atelier");
  await clic(/Je commence/);
  await p.getByRole("button", { name: /Fabrication terminée/ }).waitFor();
  await clic(/Fabrication terminée/);
  await p.getByText("Contrôle physique").waitFor();
  for (const x of await p.getByRole("checkbox").all()) await x.check();
  await photo("9-controle");
  await clic(/Contrôle validé/);
  await p.getByRole("button", { name: /Remis au client/ }).waitFor();
  await clic(/Remis au client/);
  await p.getByText("Aucune action").waitFor();
  assert.equal((await db.query("select etat from commerce.commandes where id=$1", [c.id])).rows[0].etat, "remise");
  assert.deepEqual(erreurs, []);
  console.log("✓", nom, c.numero, "du configurateur à la remise");
  await ctx.close();
}
await b.close();
await db.end();
process.exit(0);
