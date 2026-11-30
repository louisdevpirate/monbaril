// Recette de bout en bout (Master Spec §79), contre le site compilé.
//   node tests/outils/recette.mjs [--sans-build] [--garder]
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";
import Stripe from "stripe";
import { ADMIN, CLIENT, DATABASE_URL, EMAILS, PORTS, RACINE, SECRET, WEBHOOK, construire, cookieSupabase, demarrerPostgres, demarrerStripe, demarrerSupabase, demarrerWeb } from "./environnement.mjs";

const W = `http://127.0.0.1:${PORTS.web}`;
const S = `http://127.0.0.1:${PORTS.stripe}`;
const stripe = new Stripe("sk_test_x");
const jeton = (portee, id) => createHmac("sha256", SECRET).update(`${portee}:${id}${portee.startsWith("atelier") ? ":1" : ""}`).digest("base64url").slice(0, 32);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

rmSync(EMAILS, { recursive: true, force: true });
mkdirSync(EMAILS, { recursive: true });
const nettoyage = [];
const fermer = () => nettoyage.reverse().forEach((f) => f());
process.on("exit", fermer);
process.on("SIGINT", () => process.exit(1));
nettoyage.push(await demarrerStripe());
nettoyage.push(await demarrerSupabase());
if (!process.argv.includes("--sans-build")) await construire();
nettoyage.push(await demarrerPostgres());
let web = await demarrerWeb();
nettoyage.push(() => web.arreter());

const db = new pg.Pool({ connectionString: DATABASE_URL, max: 4 });
db.on("error", () => {});
const sql = async (t, p = []) => (await db.query(t, p)).rows;
let ipn = 0;
/** Chaque scénario a son adresse : le limiteur est testé à part. */
let ip = "10.0.0.1";
const api = async (chemin, corps, o = {}) => {
  const r = await fetch(W + chemin, { method: corps === undefined ? "GET" : "POST", headers: { "x-forwarded-for": ip, ...(corps !== undefined ? { "Content-Type": "application/json" } : {}), ...(o.headers ?? {}) }, body: corps === undefined ? undefined : typeof corps === "string" ? corps : JSON.stringify(corps), redirect: "manual" });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = t; }
  return { s: r.status, d, h: r.headers };
};
const emails = () => { try { return readdirSync(EMAILS).filter((f) => f.endsWith(".txt")).map((f) => ({ f, t: readFileSync(path.join(EMAILS, f), "utf8") })); } catch { return []; } };
const emailDe = async (motif, essais = 30) => { for (let i = 0; i < essais; i++) { const e = emails().find((x) => motif.test(x.t)); if (e) return e.t; await attendre(200); } return null; };

const image = (w, h, f = "png") => sharp({ create: { width: w, height: h, channels: 4, background: { r: 200, g: 30, b: 30, alpha: f === "png" ? 0.5 : 1 } } })[f]().toBuffer();
const televerser = async (buf, nom = "logo.png", type = "image/png") => { const f = new FormData(); f.append("fichier", new Blob([buf], { type }), nom); const r = await fetch(`${W}/api/fichiers`, { method: "POST", body: f, headers: { "x-forwarded-for": ip } }); return { s: r.status, d: await r.json() }; };
const cfg = (o) => ({ version: 1, offre: "monochrome", ral: "RAL 2008", finition: "brillant", visuels: [], ...o });
const creerCfg = (c, fichiers = [], apercu) => api("/api/configurations", { configuration: cfg(c), fichiers, apercu });
const commander = (lignes, o = {}) => api("/api/commandes", {
  cleIdempotence: o.cle ?? randomUUID(), lignes,
  client: { nom: "Camille Essai", email: o.email ?? "camille@exemple.test", telephone: "06 00 00 00 00" },
  remise: { mode: "retrait", codePostal: "21000", commune: "Dijon", adresse: "1 rue de l'Essai", ...(o.remise ?? {}) },
  consentements: { cgv: true, configuration: true, personnalise: true, ...(o.consentements ?? {}) },
  ...(o.extra ?? {}),
}, { headers: o.headers });
const lire = async (numero) => (await sql(`select * from commerce.commandes where numero=$1`, [numero]))[0];
const webhook = async (type, objet, id = `evt_${randomUUID()}`, signature) => {
  const corps = JSON.stringify({ id, object: "event", type, created: 1, data: { object: objet }, api_version: "2024-04-10" });
  return api("/api/stripe/webhook", corps, { headers: { "stripe-signature": signature ?? stripe.webhooks.generateTestHeaderString({ payload: corps, secret: WEBHOOK }) } });
};
const regler = async (c, o = {}) => {
  const pi = o.pi ?? `pi_${randomUUID()}`;
  const s = await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=${pi}${o.montant ? `&amount_total=${o.montant}` : ""}`)).json();
  return { s, pi, r: o.sansWebhook ? null : await webhook("checkout.session.completed", s, o.evt) };
};
const achat = async (c = {}, o = {}) => { const k = await creerCfg(c, o.fichiers); assert.equal(k.s, 201, JSON.stringify(k.d)); const r = await commander([{ configurationId: k.d.id, quantite: o.quantite ?? 1 }], o); assert.equal(r.s, 201, JSON.stringify(r.d)); return { numero: r.d.numero, k: k.d, c: await lire(r.d.numero) }; };
const version = async (id) => { const h = await (await fetch(`${W}/atelier/${id}?j=${jeton("atelier", id)}`)).text(); return /version (?:<!-- -->)?([0-9a-f]{12})/.exec(h)?.[1]; };
const atelier = async (id, vers, o = {}) => api(`/api/atelier/${id}/action?j=${jeton("atelier", id)}`, { action: "etat", vers, operateur: "Sacha Atelier", message: o.message ?? "", version: o.version ?? (await version(id)), controles: o.controles ?? [], ...(o.extra ?? {}) });
const CTRL = ["etat", "couleur", "finition", "graphique", "commande"];
const admin = (corps) => api("/api/gestion/action", corps, { headers: { cookie: cookieSupabase(ADMIN) } });

const resultats = [];
const filtre = process.env.FILTRE && new RegExp(process.env.FILTRE, "i");
const cas = async (groupe, nom, fn) => {
  if (filtre && !filtre.test(nom + groupe)) return;
  ip = `10.1.${Math.floor(++ipn / 250)}.${(ipn % 250) + 1}`;
  const t = Date.now();
  try { await fn(); resultats.push({ groupe, nom, ok: true, ms: Date.now() - t }); console.log("✓", groupe, "—", nom); }
  catch (e) { resultats.push({ groupe, nom, ok: false, err: String(e.message).slice(0, 400) }); console.error("✗", groupe, "—", nom, "\n  ", e.message, "\n", e.stack?.split("\n").find((l) => l.includes("recette.mjs"))); }
};

// ── Offres ────────────────────────────────────────────────────────────────
await cas("Commande", "Monochrome 329 €, jusqu'au dossier", async () => {
  const { c, numero } = await achat();
  assert.equal(c.total, 32900); assert.equal(c.etat, "attente_paiement");
  const { r } = await regler(c); assert.equal(r.s, 200);
  const p = await lire(numero);
  assert.equal(p.etat, "prete_fabrication"); assert.ok(p.paye_le); assert.match(p.facture_numero, /^F-\d{4}-\d{4}$/);
  assert.ok(await emailDe(new RegExp(`Objet: ${numero} — commande et paiement confirmés`)));
  assert.ok(await emailDe(new RegExp(`\\[Fabrication\\] ${numero}`)));
});
await cas("Commande", "Signature 379 € (modèle d'essai)", async () => { const { c } = await achat({ offre: "signature", modele: "essai-technique" }); assert.equal(c.total, 37900); });
await cas("Commande", "Custom 399 € avec visuel valide", async () => {
  const f = await televerser(await image(2400, 1200)); assert.equal(f.s, 201, JSON.stringify(f.d));
  const { c, numero } = await achat({ offre: "custom", droitsDeclares: true, visuels: [{ zone: "milieu", fichierId: f.d.id, x: 10, y: 5, largeur: 300, rotation: 0 }] }, { fichiers: [f.d] });
  assert.equal(c.total, 39900); await regler(c); assert.equal((await lire(numero)).etat, "prete_fabrication");
});
await cas("Commande", "Panier mixte, total recalculé", async () => { const a = await creerCfg({}); const f = await televerser(await image(2400, 1200)); const b = await creerCfg({ offre: "custom", droitsDeclares: true, visuels: [{ zone: "haute", fichierId: f.d.id, x: 0, y: 0, largeur: 300, rotation: 0 }] }, [f.d]); const r = await commander([{ configurationId: a.d.id, quantite: 2 }, { configurationId: b.d.id, quantite: 1 }]); assert.equal((await lire(r.d.numero)).total, 2 * 32900 + 39900); });
await cas("Commande", "Prix envoyé par le navigateur ignoré", async () => { const k = await api("/api/configurations", { configuration: { ...cfg({}), prix: 1, prixUnitaire: 1 }, prixUnitaire: 1 }); assert.equal(k.d.prixUnitaire, 32900); const r = await commander([{ configurationId: k.d.id, quantite: 1, prix: 1, prix_unitaire: 1 }], { extra: { total: 1 } }); assert.equal((await lire(r.d.numero)).total, 32900); });
await cas("Commande", "Cinq barils renvoyés vers Entreprise", async () => { const k = await creerCfg({}); assert.equal((await commander([{ configurationId: k.d.id, quantite: 5 }])).s, 422); assert.equal((await commander([{ configurationId: k.d.id, quantite: 3 }, { configurationId: k.d.id, quantite: 2 }])).s, 422); });
await cas("Commande", "Quantités négative, nulle, décimale refusées", async () => { const k = await creerCfg({}); for (const n of [-1, 0, 1.5, "2"]) assert.equal((await commander([{ configurationId: k.d.id, quantite: n }])).s, 422); });
await cas("Commande", "Consentements obligatoires", async () => { const k = await creerCfg({}); assert.equal((await commander([{ configurationId: k.d.id, quantite: 1 }], { consentements: { cgv: false } })).s, 422); });
await cas("Commande", "Configuration inexistante refusée", async () => assert.equal((await commander([{ configurationId: randomUUID(), quantite: 1 }])).s, 422));

await cas("Territoire", "Retrait depuis Paris refusé avant paiement", async () => { const k = await creerCfg({}); const n = (await (await fetch(`${S}/_test/sessions`)).json()).n; const r = await commander([{ configurationId: k.d.id, quantite: 1 }], { remise: { codePostal: "75011", commune: "Paris" } }); assert.equal(r.s, 422); assert.equal(r.d.code, "hors_zone"); assert.equal((await (await fetch(`${S}/_test/sessions`)).json()).n, n); });
await cas("Territoire", "Livraison (fermée) refusée, liste d'attente ouverte", async () => { const k = await creerCfg({}); assert.equal((await commander([{ configurationId: k.d.id, quantite: 1 }], { remise: { mode: "livraison", adresse: "1 rue" } })).s, 422); assert.equal((await api("/api/liste-attente", { email: "loin@exemple.test", codePostal: "69001" })).s, 201); });

// ── Configuration et fichiers ────────────────────────────────────────────
await cas("Configuration", "Hors zone, basse résolution, teinte et finition inconnues refusés", async () => {
  const f = await televerser(await image(2400, 1200)); const petit = await televerser(await image(300, 200));
  const v = (o) => ({ offre: "custom", droitsDeclares: true, visuels: [{ zone: "milieu", fichierId: f.d.id, x: 0, y: 0, largeur: 300, rotation: 0, ...o }] });
  assert.equal((await creerCfg(v({ x: 290 }), [f.d])).d.erreurs[0].code, "hors_zone");
  assert.equal((await creerCfg(v({ fichierId: petit.d.id, largeur: 250 }), [petit.d])).d.erreurs[0].code, "resolution");
  assert.equal((await creerCfg({ ral: "RAL 9999" })).s, 422); assert.equal((await creerCfg({ finition: "chrome" })).s, 422);
  assert.equal((await creerCfg({ ...v({}), droitsDeclares: false }, [f.d])).d.erreurs[0].code, "droits");
});
await cas("Configuration", "Fichier d'un autre client refusé sans son jeton", async () => { const f = await televerser(await image(2400, 1200)); const c = { offre: "custom", droitsDeclares: true, visuels: [{ zone: "milieu", fichierId: f.d.id, x: 0, y: 0, largeur: 300, rotation: 0 }] }; assert.equal((await creerCfg(c, [])).s, 422); assert.equal((await creerCfg(c, [{ id: f.d.id, jeton: "x".repeat(32) }])).s, 422); assert.equal((await api(`/api/fichiers/${f.d.id}`)).s, 404); });
await cas("Configuration", "Immuable en base", async () => { const k = await creerCfg({}); await assert.rejects(sql(`update commerce.configurations set prix_unitaire=1 where id=$1`, [k.d.id]), /immuable/); });
await cas("Fichiers", "SVG, HTML, PDF, texte déguisés refusés", async () => { for (const [b, n, t] of [["<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "a.svg", "image/svg+xml"], ["<svg xmlns='http://www.w3.org/2000/svg' width='500' height='500'/>", "a.png", "image/png"], ["%PDF-1.4", "a.png", "image/png"], ["bonjour", "a.jpg", "image/jpeg"], ["", "a.png", "image/png"]]) { const r = await televerser(Buffer.from(b), n, t); assert.ok([400, 415].includes(r.s), `${n} ${r.s}`); } });
await cas("Fichiers", "Trop petit, trop lourd, trop allongé refusés", async () => { assert.equal((await televerser(await image(100, 100))).s, 422); assert.equal((await televerser(Buffer.alloc(4.3 * 1024 * 1024, 1))).s, 413); assert.equal((await televerser(await image(6000, 220))).s, 422); });
await cas("Fichiers", "Charge cachée et métadonnées retirées", async () => { const j = await sharp(await image(600, 600, "jpeg")).withExif({ IFD0: { Copyright: "SECRET-EXIF" } }).jpeg().toBuffer(); const f = await televerser(Buffer.concat([j, Buffer.from("<script>CHARGE</script>")]), "a.jpg", "image/jpeg"); assert.equal(f.s, 201); const r = Buffer.from(await (await fetch(W + f.d.url)).arrayBuffer()).toString("latin1"); assert.ok(!/CHARGE|SECRET-EXIF/.test(r)); });

// ── Paiement ─────────────────────────────────────────────────────────────
await cas("Paiement", "Signature de webhook invalide refusée", async () => { const { c, numero } = await achat(); const s = await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&payment_status=paid`)).json(); assert.equal((await webhook("checkout.session.completed", s, undefined, "t=1,v1=faux")).s, 400); assert.equal((await lire(numero)).etat, "attente_paiement"); });
await cas("Paiement", "Échec : e-mail, reprise, puis succès", async () => { const { c, numero } = await achat(); await webhook("payment_intent.payment_failed", { id: "pi_x", metadata: { commande_id: c.id }, last_payment_error: { code: "card_declined" } }); assert.equal((await lire(numero)).etat, "attente_paiement"); assert.ok(await emailDe(new RegExp(`${numero} — votre paiement n'a pas abouti`))); const r = await api(`/api/commandes/${c.id}/paiement?j=${jeton("suivi", c.id)}`, {}); assert.equal(r.s, 200); await regler(await lire(numero)); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Paiement", "Session expirée : nouvelle session, commande conservée", async () => { const { c, numero } = await achat(); await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&status=expired`)).json(); await webhook("checkout.session.expired", { id: c.stripe_session_id }); await api(`/api/commandes/${c.id}/paiement?j=${jeton("suivi", c.id)}`, {}); const d = await lire(numero); assert.notEqual(d.stripe_session_id, c.stripe_session_id); await regler(d); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Paiement", "Événement dupliqué (même id, puis autre id), concurrence ×8", async () => { const { c, numero } = await achat(); const s = await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=pi_dup_${c.id}`)).json(); await Promise.all(Array.from({ length: 8 }, (_, i) => webhook("checkout.session.completed", s, i < 4 ? `evt_dup_${c.id}` : undefined))); const p = await lire(numero); assert.equal(p.etat, "prete_fabrication"); assert.equal((await sql(`select count(*)::int n from commerce.evenements where commande_id=$1 and etat_vers='payee'`, [c.id]))[0].n, 1); assert.equal((await sql(`select count(*)::int n from commerce.emails where cle=$1`, [`${c.id}:confirmation`]))[0].n, 1); });
await cas("Paiement", "Double clic : une seule commande, une seule session", async () => { const k = await creerCfg({}); const cle = randomUUID(); const r = await Promise.all(Array.from({ length: 5 }, () => commander([{ configurationId: k.d.id, quantite: 1 }], { cle }))); assert.equal(new Set(r.filter((x) => x.s === 201).map((x) => x.d.numero)).size, 1); assert.equal((await sql(`select count(*)::int n from commerce.commandes where cle_idempotence=$1`, [cle]))[0].n, 1); assert.equal((await commander([{ configurationId: k.d.id, quantite: 2 }], { cle })).s, 409); });
await cas("Paiement", "Montant différent : incident, pas de fabrication", async () => { const { c, numero } = await achat(); await regler(c, { montant: 100 }); assert.equal((await lire(numero)).etat, "incident"); assert.ok(await emailDe(new RegExp(`\\[À traiter\\] ${numero}`))); });
await cas("Paiement", "Paiement orphelin signalé, jamais perdu", async () => { const r = await webhook("checkout.session.completed", { id: `cs_test_orphelin${Date.now()}`, payment_status: "paid", amount_total: 100, currency: "eur", metadata: {} }); assert.equal(r.d.resultat, "inconnue"); assert.ok((await sql(`select 1 from commerce.incidents where cle like 'orphelin:%'`)).length); });
await cas("Paiement", "Webhook perdu : la page de succès confirme", async () => { const { c, numero } = await achat(); await regler(c, { sansWebhook: true }); const r = await api(`/api/commandes/par-session?session_id=${c.stripe_session_id}`); assert.equal(r.d.payee, true); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Paiement", "Webhook perdu et page fermée : la tâche quotidienne rattrape", async () => { const { c, numero } = await achat(); await regler(c, { sansWebhook: true }); assert.equal((await api("/api/cron/exploitation")).s, 401); const r = await api("/api/cron/exploitation", undefined, { headers: { authorization: "Bearer cron-recette" } }); assert.equal(r.s, 200, JSON.stringify(r.d)); for (const v of Object.values(r.d)) assert.ok(!String(v).startsWith("échec"), JSON.stringify(r.d)); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Paiement", "Panne Stripe à la création : reprise sans doublon", async () => { const k = await creerCfg({}); const cle = randomUUID(); await fetch(`${S}/_test/panne?n=9`); const a = await commander([{ configurationId: k.d.id, quantite: 1 }], { cle }); assert.equal(a.s, 500); await fetch(`${S}/_test/panne?n=0`); const b = await commander([{ configurationId: k.d.id, quantite: 1 }], { cle }); assert.equal(b.s, 201); assert.equal((await sql(`select count(*)::int n from commerce.commandes where cle_idempotence=$1`, [cle]))[0].n, 1); });
await cas("Paiement", "Remboursement total par la gestion : annulation confirmée par Stripe", async () => { const { c, numero } = await achat(); const { pi } = await regler(c); assert.equal((await admin({ type: "rembourser", id: c.id, montant: 32900, confirmation: "faux" })).s, 422); assert.equal((await admin({ type: "rembourser", id: c.id, montant: 99900, confirmation: numero })).s, 422); assert.equal((await admin({ type: "rembourser", id: c.id, montant: 32900, confirmation: numero })).s, 200); assert.equal((await lire(numero)).etat, "prete_fabrication"); await webhook("charge.refunded", { id: "ch_1", payment_intent: pi, amount_refunded: 32900, refunded: true }); assert.equal((await lire(numero)).etat, "annulee"); assert.ok(await emailDe(new RegExp(`${numero} — commande annulée`))); });
await cas("Paiement", "Litige bancaire signalé", async () => { const { c } = await achat(); const { pi } = await regler(c); await webhook("charge.dispute.created", { id: `dp_${c.id}`, payment_intent: pi, amount: 32900, reason: "fraudulent" }); assert.ok((await sql(`select 1 from commerce.incidents where cle=$1`, [`litige:dp_${c.id}`])).length); });

// ── Fabrication ──────────────────────────────────────────────────────────
await cas("Fabrication", "Dossier PDF et archive ZIP complets", async () => {
  const f = await televerser(await image(2400, 1200)); const ap = `data:image/jpeg;base64,${(await image(400, 400, "jpeg")).toString("base64")}`;
  const k = await creerCfg({ offre: "custom", ral: "RAL 3020", finition: "graine", droitsDeclares: true, visuels: [{ zone: "haute", fichierId: f.d.id, x: 20, y: -10, largeur: 250, rotation: 12 }, { zone: "basse", fichierId: f.d.id, x: 0, y: 0, largeur: 300, rotation: 0 }] }, [f.d], ap); assert.equal(k.s, 201, JSON.stringify(k.d));
  const r = await commander([{ configurationId: k.d.id, quantite: 2 }]); const c = await lire(r.d.numero); await regler(c);
  const j = jeton("atelier", c.id); const pdf = Buffer.from(await (await fetch(`${W}/api/atelier/${c.id}/dossier?j=${j}`)).arrayBuffer()); assert.equal(pdf.subarray(0, 4).toString(), "%PDF"); mkdirSync(path.join(RACINE, "docs/mission/preuves"), { recursive: true }); writeFileSync(path.join(RACINE, "docs/mission/preuves/dossier-fabrication-exemple.pdf"), pdf);
  const z = Buffer.from(await (await fetch(`${W}/api/atelier/${c.id}/archive?j=${j}`)).arrayBuffer()); writeFileSync("/tmp/mb-recette.zip", z); const l = z.toString("latin1"); for (const n of ["dossier.pdf", "article-1/visuel-haute.png", "article-1/visuel-basse.png", "article-1/configuration.json"]) assert.ok(l.includes(n), n);
  const fac = Buffer.from(await (await fetch(`${W}/api/commandes/${c.id}/facture?j=${jeton("suivi", c.id)}`)).arrayBuffer()); assert.equal(fac.subarray(0, 4).toString(), "%PDF"); writeFileSync(path.join(RACINE, "docs/mission/preuves/facture-exemple.pdf"), fac);
  assert.equal((await api(`/api/configurations/${k.d.id}/apercu`)).h.get("content-type"), "image/jpeg");
});
await cas("Fabrication", "Cycle complet jusqu'à la remise, e-mails à chaque étape", async () => {
  const { c, numero } = await achat(); await regler(c);
  assert.equal((await atelier(c.id, "prete_remise", { controles: CTRL })).s, 409);
  assert.equal((await atelier(c.id, "en_fabrication")).s, 200); assert.equal((await atelier(c.id, "controle_qualite")).s, 200);
  assert.equal((await atelier(c.id, "prete_remise", { controles: ["etat"] })).s, 422);
  assert.equal((await atelier(c.id, "prete_remise", { controles: CTRL })).s, 200); assert.equal((await atelier(c.id, "remise")).s, 200);
  for (const m of ["entre en fabrication", "votre baril est prêt", "bienvenue à votre baril"]) assert.ok(await emailDe(new RegExp(`${numero} — .*${m}`)), m);
  const e = await sql(`select details from commerce.evenements where commande_id=$1 and etat_vers='prete_remise'`, [c.id]); assert.equal(e[0].details.operateur, "Sacha Atelier"); assert.equal(e[0].details.controles.length, 5);
});
await cas("Fabrication", "Commande non payée : fabrication impossible", async () => { const { c } = await achat(); assert.equal((await atelier(c.id, "en_fabrication")).s, 409); });
await cas("Fabrication", "Résolution moyenne : bon à tirer, correction, puis accord", async () => {
  const f = await televerser(await image(1200, 600)); const { c, numero } = await achat({ offre: "custom", droitsDeclares: true, visuels: [{ zone: "milieu", fichierId: f.d.id, x: 0, y: 0, largeur: 300, rotation: 0 }] }, { fichiers: [f.d] }); await regler(c);
  assert.equal((await lire(numero)).etat, "attente_validation_graphique"); const j = jeton("suivi", c.id);
  assert.equal((await api(`/api/commandes/${c.id}/reponse?j=${j}`, { action: "approuver" })).s, 409); assert.equal((await atelier(c.id, "en_fabrication")).s, 409);
  assert.equal((await atelier(c.id, undefined, { extra: { action: "bat" }, message: "Voici le rendu." })).s, 200); assert.ok(await emailDe(new RegExp(`${numero} — votre bon à tirer`)));
  assert.equal((await api(`/api/commandes/${c.id}/reponse?j=${j}`, { action: "corriger", message: "Un peu plus bas" })).s, 200); assert.equal((await lire(numero)).etat, "informations_manquantes");
  assert.equal((await atelier(c.id, "attente_validation_graphique")).s, 200); assert.equal((await atelier(c.id, undefined, { extra: { action: "bat" } })).s, 200);
  assert.equal((await api(`/api/commandes/${c.id}/reponse?j=${j}`, { action: "approuver" })).s, 200); assert.equal((await lire(numero)).etat, "prete_fabrication"); assert.ok((await lire(numero)).bat_approuve_le);
});
await cas("Fabrication", "Incident atelier : explication exigée, gestion prévenue", async () => { const { c, numero } = await achat(); await regler(c); assert.equal((await atelier(c.id, "incident")).s, 422); assert.equal((await atelier(c.id, "incident", { message: "Fût cabossé à la livraison" })).s, 200); assert.ok(await emailDe(new RegExp(`${numero} : incident de fabrication`))); });

// ── Modification ─────────────────────────────────────────────────────────
const modifier = async (c, ral = "RAL 5010") => { const l = (await sql(`select id from commerce.lignes where commande_id=$1`, [c.id]))[0]; return api(`/api/commandes/${c.id}/modifier?j=${jeton("suivi", c.id)}`, { ligneId: l.id, ral, finition: "mat" }); };
await cas("Modification", "Avant fabrication : acceptée, tracée, ancienne version conservée", async () => { const { c, numero, k } = await achat(); await regler(c); const v1 = await version(c.id); assert.equal((await modifier(c)).s, 200); const l = (await sql(`select * from commerce.lignes where commande_id=$1`, [c.id]))[0]; assert.match(l.libelle, /RAL 5010.*Mat/); assert.equal(l.prix_unitaire, 32900); assert.notEqual(l.configuration_id, k.id); assert.equal((await sql(`select 1 from commerce.configurations where id=$1`, [k.id])).length, 1); assert.ok(await emailDe(new RegExp(`${numero} — modification enregistrée`))); assert.ok(await emailDe(new RegExp(`${numero} — dossier modifié`))); assert.equal((await atelier(c.id, "en_fabrication", { version: v1 })).d.code, "version"); });
await cas("Modification", "Après début de fabrication : refusée", async () => { const { c } = await achat(); await regler(c); await atelier(c.id, "en_fabrication"); const r = await modifier(c); assert.equal(r.s, 409); assert.equal(r.d.code, "trop_tard"); });
await cas("Modification", "Teinte invalide ou jeton faux refusés", async () => { const { c } = await achat(); await regler(c); assert.equal((await modifier(c, "RAL 0001")).s, 422); assert.equal((await api(`/api/commandes/${c.id}/modifier?j=faux`, {})).s, 404); });

// ── SAV ──────────────────────────────────────────────────────────────────
const aide = (o) => api("/api/aide", { nom: "Camille Essai", email: "camille@exemple.test", message: "Bonjour, une question.", ...o });
await cas("SAV", "Question courante résolue immédiatement", async () => { const r = await aide({ categorie: "dimensions" }); assert.equal(r.d.etat, "resolu"); assert.match(r.d.reponse, /910/); });
await cas("SAV", "Suivi : état réel, aucun lien signé à l'écran", async () => { const { c, numero } = await achat(); await regler(c); const r = await aide({ categorie: "suivi", commande: numero }); assert.match(r.d.reponse, /Prête pour fabrication/); assert.ok(!r.d.reponse.includes("?j=")); });
await cas("SAV", "Commande d'autrui : rien n'est révélé", async () => { const { c, numero } = await achat(); await regler(c); const r = await aide({ categorie: "suivi", commande: numero, email: "curieux@exemple.test" }); assert.equal(r.d.etat, "attente_client"); assert.ok(!/fabrication/i.test(r.d.reponse)); });
await cas("SAV", "Modification selon l'état de fabrication", async () => { const { c, numero } = await achat(); await regler(c); assert.equal((await aide({ categorie: "modification", commande: numero })).d.etat, "attente_client"); await atelier(c.id, "en_fabrication"); assert.equal((await aide({ categorie: "modification", commande: numero })).d.etat, "escalade"); });
await cas("SAV", "Remboursement et propos sensibles : jamais d'engagement, escalade", async () => { const { c, numero } = await achat(); await regler(c); const r = await aide({ categorie: "annulation", commande: numero }); assert.equal(r.d.etat, "escalade"); assert.ok(!/rembours(é|erons|ement accord)/i.test(r.d.reponse)); assert.equal((await aide({ categorie: "produit", message: "Je saisis mon avocat" })).d.etat, "escalade"); });
await cas("SAV", "Réponse du client, réponse de l'équipe, clôture", async () => { const r = await aide({ categorie: "fichier" }); const t = (await sql(`select * from commerce.tickets where numero=$1`, [r.d.numero]))[0]; const j = jeton("ticket", t.id); assert.equal((await api(`/api/aide/${t.id}?j=${j}`, { message: "Je n'ai que ce fichier" })).d.etat, "escalade"); assert.equal((await admin({ type: "ticket", id: t.id, message: "Nous regardons." })).s, 200); assert.ok(await emailDe(new RegExp(`${r.d.numero} — notre réponse`))); assert.equal((await api(`/api/aide/${t.id}?j=${j}`, { cloturer: true })).d.etat, "resolu"); assert.equal((await fetch(`${W}/aide/${t.id}?j=${j}`)).status, 200); assert.equal((await fetch(`${W}/aide/${t.id}?j=x`)).status, 404); });
await cas("SAV", "HTML du client neutralisé dans l'e-mail", async () => { await aide({ categorie: "autre", nom: "<img src=x onerror=alert(1)>", message: "<script>alert('INJECTION')</script>" }); for (let i = 0; i < 20; i++) { const h = readdirSync(EMAILS).filter((f) => f.endsWith(".html")).map((f) => readFileSync(path.join(EMAILS, f), "utf8")).find((x) => x.includes("INJECTION")); if (h) { assert.ok(!h.includes("<script>alert")); assert.ok(h.includes("&lt;script&gt;")); return; } await attendre(200); } assert.fail("e-mail absent"); });

// ── Entreprise ───────────────────────────────────────────────────────────
const devis = (o) => api("/api/pro", { company: "Garage Essai", name: "Alex Essai", email: "pro@exemple.test", sector: "garage", quantity: 10, ...o });
await cas("Entreprise", "Paliers 4, 5, 9, 10, 19, 20, 49, 50", async () => { for (const [n, u] of [[4, "standard"], [5, 34900], [9, 34900], [10, 32900], [19, 32900], [20, 29900], [49, 29900], [50, "devis"]]) { ip = `10.2.0.${n}`; const r = await devis({ quantity: n }); assert.equal(r.s, 201, JSON.stringify(r.d)); if (typeof u === "number") { assert.equal(r.d.chiffrage.unitaire, u); assert.equal(r.d.chiffrage.total, u * n); } else assert.equal(r.d.chiffrage.type, u); } });
await cas("Entreprise", "Proposition PDF, informations manquantes, relance unique", async () => { const r = await devis({ quantity: 20, logo: true, company: "Bar Relance" }); assert.ok(r.d.manquants.length >= 3); const v = (await sql(`select * from commerce.devis where numero=$1`, [r.d.reference]))[0]; const pdf = Buffer.from(await (await fetch(`${W}/api/pro/${v.id}/proposition?j=${jeton("devis", v.id)}`)).arrayBuffer()); assert.equal(pdf.subarray(0, 4).toString(), "%PDF"); writeFileSync(path.join(RACINE, "docs/mission/preuves/proposition-exemple.pdf"), pdf); assert.equal((await api(`/api/pro/${v.id}/proposition?j=x`)).s, 404); await sql(`update commerce.devis set cree_le=now()-interval '8 days' where id=$1`, [v.id]); for (let i = 0; i < 2; i++) await api("/api/cron/exploitation", undefined, { headers: { authorization: "Bearer cron-recette" } }); assert.equal((await sql(`select count(*)::int n from commerce.emails where cle=$1`, [`devis:${v.id}:relance`]))[0].n, 1); });
await cas("Entreprise", "Pot de miel et champs absents", async () => { const n = (await sql(`select count(*)::int n from commerce.devis`))[0].n; assert.equal((await devis({ site: "http://spam" })).s, 201); assert.equal((await devis({ email: "pas-un-mail" })).s, 422); assert.equal((await sql(`select count(*)::int n from commerce.devis`))[0].n, n); });

// ── Sécurité ─────────────────────────────────────────────────────────────
await cas("Sécurité", "Pages et API à jeton fermées sans jeton", async () => { const { c } = await achat(); for (const p of [`/suivi/${c.id}`, `/suivi/${c.id}?j=${jeton("atelier", c.id)}`, `/atelier/${c.id}`, `/atelier/${c.id}?j=${jeton("suivi", c.id)}`, "/atelier", `/api/atelier/${c.id}/dossier?j=${jeton("suivi", c.id)}`, `/api/commandes/${c.id}/facture`]) assert.equal((await fetch(W + p)).status, 404, p); });
await cas("Sécurité", "Gestion refusée aux anonymes et aux clients", async () => { assert.equal((await api("/api/gestion/action", { type: "incident", id: "1" })).s, 403); assert.equal((await api("/api/gestion/action", { type: "incident", id: "1" }, { headers: { cookie: cookieSupabase(CLIENT) } })).s, 403); assert.equal((await api("/api/gestion/export")).s, 403); const p = await fetch(`${W}/admin/ventes`, { redirect: "manual" }); assert.ok([307, 404, 403].includes(p.status) , String(p.status)); const h = await fetch(`${W}/admin/ventes?onglet=commandes`, { headers: { cookie: cookieSupabase(CLIENT) }, redirect: "manual" }); assert.ok(!(await h.text()).includes("camille@exemple.test")); });
await cas("Sécurité", "Gestion ouverte à l'administrateur, tous onglets, export CSV", async () => { for (const o of ["tout", "commandes", "sav", "devis", "prospects", "economie"]) { const r = await fetch(`${W}/admin/ventes?onglet=${o}`, { headers: { cookie: cookieSupabase(ADMIN) } }); assert.equal(r.status, 200, o); assert.ok((await r.text()).includes("Chiffre d") || o !== "tout"); } const e = await fetch(`${W}/api/gestion/export`, { headers: { cookie: cookieSupabase(ADMIN) } }); assert.equal(e.status, 200); assert.match(await e.text(), /MB-\d{4}-/); });
await cas("Sécurité", "Commandes d'un compte : seulement les siennes", async () => { await achat({}, { email: CLIENT.email }); const r = await api("/api/commandes/mes", undefined, { headers: { cookie: cookieSupabase(CLIENT) } }); assert.equal(r.d.length, 1); assert.equal((await api("/api/commandes/mes")).s, 401); });
await cas("Sécurité", "Anciennes portes fermées", async () => { for (const p of ["/api/stripe/checkout", "/api/order", "/api/email/send-confirmation", "/api/auth/login"]) assert.equal((await api(p, {})).s, 404, p); assert.equal((await api("/api/invoice/download/CMD-0001")).s, 401); });
await cas("Sécurité", "Injection SQL et JSON malformé sans effet", async () => { assert.equal((await api("/api/commandes", "{")).s, 400); const r = await aide({ categorie: "suivi", commande: "' or 1=1 --" }); assert.equal(r.d.etat, "attente_client"); assert.equal((await api(`/api/commandes/par-session?session_id=cs_'or1=1`)).s, 400); for (const c of [null, [], "x", 3]) assert.equal((await api("/api/configurations", JSON.stringify(c))).s, 422); });
await cas("Sécurité", "Limiteur de débit", async () => { let s = 0; for (let i = 0; i < 12; i++) s = (await devis({ quantity: 5 })).s; assert.equal(s, 429); });
await cas("Sécurité", "Rôles anonymes sans accès au schéma", async () => { for (const r of ["anon", "authenticated"]) { const c = await db.connect(); try { await c.query(`set role ${r}`); await assert.rejects(c.query("select * from commerce.commandes"), /permission denied/); } finally { await c.query("reset role"); c.release(); } } });
await cas("Sécurité", "Journal non réécrivable", async () => { await assert.rejects(sql(`delete from commerce.evenements`), /immuable/); });
await cas("Sécurité", "En-têtes de sécurité", async () => { const r = await fetch(W); for (const h of ["content-security-policy", "x-content-type-options", "x-frame-options", "strict-transport-security"]) assert.ok(r.headers.get(h), h); });
await cas("Sécurité", "Lien de suivi : même réponse qu'une commande existe ou non", async () => { const { numero } = await achat(); const a = await api("/api/commandes/lien", { numero, email: "camille@exemple.test" }); const b = await api("/api/commandes/lien", { numero: "MB-2026-9999", email: "x@exemple.test" }); assert.deepEqual(a.d, b.d); assert.ok(await emailDe(new RegExp(`${numero} — votre lien de suivi`))); });

// ── Exploitation ─────────────────────────────────────────────────────────
const cron = () => api("/api/cron/exploitation", undefined, { headers: { authorization: "Bearer cron-recette" } });
await cas("Exploitation", "Commande non payée annulée après 7 jours", async () => { const { c, numero } = await achat(); await sql(`update commerce.commandes set maj_le=now()-interval '8 days' where id=$1`, [c.id]); await cron(); assert.equal((await lire(numero)).etat, "annulee"); });
await cas("Exploitation", "Avis à J+7 une seule fois, clôture à J+15", async () => { const { c, numero } = await achat(); await regler(c); for (const [e, k] of [["en_fabrication"], ["controle_qualite"], ["prete_remise", CTRL], ["remise"]]) assert.equal((await atelier(c.id, e, { controles: k })).s, 200); await sql(`update commerce.commandes set remise_le=now()-interval '16 days' where id=$1`, [c.id]); await cron(); await cron(); assert.equal((await sql(`select count(*)::int n from commerce.emails where cle=$1`, [`${c.id}:avis`]))[0].n, 1); assert.equal((await lire(numero)).etat, "cloturee"); });
await cas("Exploitation", "Commande stagnante : rappel à l'atelier, signalement", async () => { const { c } = await achat(); await regler(c); await sql(`update commerce.commandes set maj_le=now()-interval '8 days' where id=$1`, [c.id]); await cron(); assert.ok((await sql(`select 1 from commerce.incidents where cle=$1`, [`stagne:${c.id}:prete_fabrication`])).length); });
await cas("Exploitation", "E-mail en échec : repris plus tard, puis signalé", async () => { await sql(`insert into commerce.emails (cle, destinataire, sujet, html, texte, tentatives, etat, prochain_essai) values ('reprise','a@b.test','s','h','t',1,'envoi',now()-interval '1 minute')`); await cron(); assert.equal((await sql(`select etat from commerce.emails where cle='reprise'`))[0].etat, "envoye"); });
await cas("Exploitation", "Interruption du serveur : commande et brouillon conservés, reprise", async () => { const { c, numero } = await achat(); web.arreter(); await attendre(800); const s = await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=pi_reprise`)).json(); web = await demarrerWeb(); await webhook("checkout.session.completed", s); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Exploitation", "Base indisponible pendant le webhook : 500, puis rejeu réussi", async () => { const { c, numero } = await achat(); const s = await (await fetch(`${S}/_test/session?id=${c.stripe_session_id}&payment_status=paid&status=complete&payment_intent=pi_panne`)).json(); const id = `evt_panne_${c.id}`; await sql(`alter table commerce.evenements rename to evenements_x`); let r; try { r = await webhook("checkout.session.completed", s, id); } finally { await sql(`alter table commerce.evenements_x rename to evenements`); } assert.equal(r.s, 500); assert.equal((await lire(numero)).etat, "attente_paiement"); assert.equal((await webhook("checkout.session.completed", s, id)).d.resultat, "confirme"); assert.equal((await lire(numero)).etat, "prete_fabrication"); });
await cas("Exploitation", "Sauvegarde et restauration des commandes payées", async () => { const { execFileSync } = await import("node:child_process"); const bin = readdirSync("/opt/homebrew/bin").includes("pg_dump-17") ? "-17" : ""; const dump = execFileSync(`/opt/homebrew/bin/pg_dump${bin}`, ["-n", "commerce", DATABASE_URL], { maxBuffer: 1e9 }); const n = (await sql(`select count(*)::int n from commerce.commandes where paye_le is not null`))[0].n; await sql("create database restauration"); const u = DATABASE_URL.replace(/monbaril$/, "restauration"); execFileSync(`/opt/homebrew/bin/psql${bin}`, ["-q", "-v", "ON_ERROR_STOP=1", u], { input: dump, stdio: ["pipe", "ignore", "pipe"], maxBuffer: 1e9 }); const d = new pg.Client({ connectionString: u }); await d.connect(); assert.equal((await d.query(`select count(*)::int n from commerce.commandes where paye_le is not null`)).rows[0].n, n); await d.end(); });

// ── Pages ────────────────────────────────────────────────────────────────
await cas("Pages", "Pages publiques servies", async () => { for (const p of ["/", "/configurateur", "/custom", "/signature", "/pro", "/categories", "/categories/monochromes", "/products/baril-monochrome", "/cart", "/commande", "/suivi", "/aide", "/faq", "/terms", "/privacy", "/mentions-legales", "/contact", "/about", "/blog", "/sitemap.xml", "/robots.txt", "/llms.txt"]) { const r = await fetch(W + p); assert.equal(r.status, 200, p); } });
await cas("Pages", "Plus aucun prix ou territoire périmé dans le HTML", async () => { for (const p of ["/", "/configurateur", "/custom", "/pro", "/categories", "/categories/monochromes", "/products/baril-monochrome", "/faq", "/terms", "/contact", "/llms.txt", "/blog/prix-baril-deco-fut-metallique-200-litres"]) { const h = await (await fetch(W + p)).text(); for (const m of [/(?<![\d.])400(?:,00)?\s?€/, /Monaco/i, /TVA récupérable/i]) assert.ok(!m.test(h), `${p} : ${m}`); } });

const ok = resultats.filter((r) => r.ok).length;
const md = [`# Recette automatique`, ``, `${new Date().toLocaleString("fr-FR")} — **${ok}/${resultats.length}** scénarios réussis.`, ``, `Site compilé (\`next build\`), PostgreSQL réel jetable, Stripe et Supabase simulés, e-mails interceptés. Aucun appel à la production.`, ``, `| Groupe | Scénario | Résultat |`, `|---|---|---|`, ...resultats.map((r) => `| ${r.groupe} | ${r.nom} | ${r.ok ? "réussi" : `**échec** — ${r.err.replace(/\|/g, "/").replace(/\n/g, " ")}`} |`)].join("\n");
if (!filtre) { mkdirSync(path.join(RACINE, "docs/mission/preuves"), { recursive: true }); writeFileSync(path.join(RACINE, "docs/mission/preuves/recette.md"), md + "\n"); }
console.log(`\n${ok}/${resultats.length}`);
if (ok < resultats.length) writeFileSync("/tmp/mb-recette-journal.log", web.journal());
if (process.argv.includes("--garder")) { console.log("Serveurs laissés ouverts sur", W); await new Promise(() => {}); }
await db.end();
process.exit(ok === resultats.length ? 0 : 1);
