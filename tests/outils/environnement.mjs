// Environnement de recette isolé : Postgres jetable, Stripe et Supabase
// simulés, e-mails déposés dans un dossier. Rien ne sort de la machine.
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import pg from "pg";

export const PORTS = { pg: 54329, supabase: 54330, stripe: 54331, web: 3110 };
export const RACINE = path.resolve(import.meta.dirname, "../..");
export const DATABASE_URL = `postgres://monbaril@127.0.0.1:${PORTS.pg}/monbaril`;
export const ADMIN = { id: "00000000-0000-4000-8000-000000000001", email: "admin@exemple.test", jeton: "jeton-admin" };
export const CLIENT = { id: "00000000-0000-4000-8000-000000000002", email: "client@exemple.test", jeton: "jeton-client" };

export async function demarrerPostgres() {
  const dossier = mkdtempSync(path.join(tmpdir(), "mb-pg-"));
  const bin = existsSync("/opt/homebrew/bin/initdb-17") ? "-17" : "";
  execFileSync(`/opt/homebrew/bin/initdb${bin}`, ["-D", dossier, "-U", "monbaril", "--auth=trust", "-E", "UTF8"], { stdio: "ignore", env: { ...process.env, LC_ALL: "C" } });
  execFileSync(`/opt/homebrew/bin/pg_ctl${bin}`, ["-D", dossier, "-w", "-o", `-p ${PORTS.pg} -k ${dossier} -c listen_addresses=127.0.0.1`, "-l", path.join(dossier, "log"), "start"], { stdio: "ignore", env: { ...process.env, LC_ALL: "C" } });
  const c = new pg.Client({ connectionString: DATABASE_URL.replace(/\/monbaril$/, "/postgres") });
  await c.connect();
  await c.query("create database monbaril");
  await c.query("create role anon; create role authenticated;");
  await c.end();
  const sql = readFileSync(path.join(RACINE, "db/migrations/001_commerce.sql"), "utf8");
  const d = new pg.Client({ connectionString: DATABASE_URL });
  await d.connect();
  await d.query(sql);
  await d.query(sql); // rejouable
  await d.end();
  return () => {
    try { execFileSync(`/opt/homebrew/bin/pg_ctl${bin}`, ["-D", dossier, "-m", "immediate", "stop"], { stdio: "ignore" }); } catch {}
    rmSync(dossier, { recursive: true, force: true });
  };
}

const lire = (req) => new Promise((r) => { let b = ""; req.on("data", (x) => (b += x)); req.on("end", () => r(b)); });

/** Stripe simulé : sessions, remboursements, idempotence. */
export function demarrerStripe() {
  const sessions = new Map(), idem = new Map(), remboursements = [];
  let panne = 0, perte = 0;
  const s = createServer(async (req, res) => {
    const corps = new URLSearchParams(await lire(req));
    const env = (code, o) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    const u = new URL(req.url, "http://x");
    if (u.pathname === "/_test/panne") { panne = Number(u.searchParams.get("n")); return env(200, {}); }
    if (u.pathname === "/_test/session") {
      const x = sessions.get(u.searchParams.get("id"));
      if (x) for (const [k, v] of u.searchParams) if (k !== "id") x[k] = k === "amount_total" ? Number(v) : v;
      return env(200, x ?? null);
    }
    if (u.pathname === "/_test/sessions") return env(200, { n: sessions.size, remboursements });
    if (panne > 0) { panne--; return env(500, { error: { type: "api_error", message: "panne simulée" } }); }
    const cle = req.headers["idempotency-key"];
    if (cle && idem.has(cle)) {
      // Comme le vrai Stripe : même clé, autres paramètres = erreur.
      const x = idem.get(cle);
      return x.corps === corps.toString() ? env(200, x.o) : env(400, { error: { type: "idempotency_error", message: "Keys for idempotent requests can only be used with the same parameters" } });
    }
    if (req.method === "POST" && u.pathname === "/v1/checkout/sessions") {
      let total = 0;
      for (let i = 0; corps.has(`line_items[${i}][quantity]`); i++) total += Number(corps.get(`line_items[${i}][quantity]`)) * Number(corps.get(`line_items[${i}][price_data][unit_amount]`));
      const id = `cs_test_${randomBytes(16).toString("hex")}`;
      const o = { id, object: "checkout.session", livemode: false, status: "open", payment_status: "unpaid", url: `http://127.0.0.1:${PORTS.stripe}/pay/${id}`, amount_total: total, currency: "eur", payment_intent: null, customer_email: corps.get("customer_email"), metadata: { commande_id: corps.get("metadata[commande_id]"), numero: corps.get("metadata[numero]") }, success_url: corps.get("success_url") };
      sessions.set(id, o);
      if (cle) idem.set(cle, { o, corps: corps.toString() });
      // Session créée chez Stripe, réponse perdue en route.
      if (perte) { perte = 0; req.socket.destroy(); return; }
      return env(200, o);
    }
    const x = /^\/v1\/checkout\/sessions\/(.+)\/expire$/.exec(u.pathname);
    if (x && sessions.has(x[1])) { sessions.get(x[1]).status = "expired"; return env(200, sessions.get(x[1])); }
    if (u.pathname === "/_test/perte") { perte = 1; return env(200, {}); }
    const m = /^\/v1\/checkout\/sessions\/(.+)$/.exec(u.pathname);
    if (m) return sessions.has(m[1]) ? env(200, sessions.get(m[1])) : env(404, { error: { message: "absente" } });
    if (u.pathname === "/v1/refunds") { const r = { id: `re_${remboursements.length}`, payment_intent: corps.get("payment_intent"), amount: Number(corps.get("amount")) }; remboursements.push(r); if (cle) idem.set(cle, { o: r, corps: corps.toString() }); return env(200, r); }
    const p = /^\/pay\/(.+)$/.exec(u.pathname);
    if (p) { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(`<h1>Stripe simulé</h1><p>${sessions.get(p[1])?.amount_total}</p>`); }
    env(404, { error: { message: u.pathname } });
  });
  return new Promise((r) => s.listen(PORTS.stripe, "127.0.0.1", () => r(() => s.close())));
}

/** Supabase simulé : authentification, profils, catalogue en lecture. */
export function demarrerSupabase() {
  const gens = [ADMIN, CLIENT];
  const s = createServer((req, res) => {
    const env = (code, o) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }); res.end(JSON.stringify(o)); };
    if (req.method === "OPTIONS") return env(200, {});
    const u = new URL(req.url, "http://x");
    const qui = gens.find((g) => req.headers.authorization === `Bearer ${g.jeton}`);
    if (u.pathname === "/auth/v1/user") return qui ? env(200, { id: qui.id, aud: "authenticated", email: qui.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: {}, user_metadata: {} }) : env(401, { msg: "non" });
    if (u.pathname === "/rest/v1/profiles") return env(200, { role: qui?.id === ADMIN.id ? "admin" : "user", username: "test" });
    const un = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    const produit = { id: "product-baril-monochrome", title: "Baril Monochrome", slug: "baril-monochrome", price: 40000, image: "/images/products/card.jpg", description: "Fût métallique 200 L thermolaqué dans la teinte RAL de votre choix.", categoryid: "monochromes", is_active: true, is_featured: true, created_at: "2026-08-11T00:00:00Z" };
    const categorie = { id: "monochromes", title: "Les Monochromes", slug: "monochromes", image: "/images/collections/closeup.jpg", description: "Le fût 200 L thermolaqué.", is_active: true, created_at: "2026-08-11T00:00:00Z" };
    if (u.pathname === "/rest/v1/products") return env(200, un ? produit : u.search.includes("neq") ? [] : [produit]);
    if (u.pathname === "/rest/v1/categories") return env(200, un ? categorie : [categorie]);
    return env(200, un ? null : []);
  });
  return new Promise((r) => s.listen(PORTS.supabase, "127.0.0.1", () => r(() => s.close())));
}

export const cookieSupabase = (g) =>
  `sb-127-auth-token=${encodeURIComponent("base64-" + Buffer.from(JSON.stringify({ access_token: g.jeton, refresh_token: "r", token_type: "bearer", expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: g.id, email: g.email } })).toString("base64url"))}`;

export const EMAILS = path.join(tmpdir(), "monbaril-recette-emails");
export const SECRET = createHash("sha256").update("recette").digest("hex");
export const WEBHOOK = "whsec_recette";

export const ENV = {
  ...process.env,
  NODE_ENV: "production",
  NEXT_DIST_DIR: ".next-test",
  NEXT_TELEMETRY_DISABLED: "1",
  DATABASE_URL,
  COMMERCE_SECRET: SECRET,
  JWT_SECRET: SECRET,
  CRON_SECRET: "cron-recette",
  NEXT_PUBLIC_BASE_URL: `http://127.0.0.1:${PORTS.web}`,
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PORTS.supabase}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  STRIPE_SECRET_KEY: "sk_test_recette",
  STRIPE_WEBHOOK_SECRET: WEBHOOK,
  STRIPE_BOUCHON_PORT: String(PORTS.stripe),
  RESEND_API_KEY: "re_aucune",
  EMAIL_TRANSPORT: "dossier",
  EMAIL_DOSSIER: EMAILS,
  GESTION_EMAIL: "gestion@exemple.test",
  ATELIER_EMAIL: "atelier@exemple.test",
  NEXT_PUBLIC_GA_ID: "",
  NEXT_PUBLIC_REVIEW_URL: "https://exemple.test/avis",
  SIGNATURE_ESSAI: "1",
  GOOGLE_SITE_VERIFICATION: "",
};

/** Asynchrone : les serveurs simulés vivent dans ce processus et doivent répondre au build. */
export const construire = () =>
  new Promise((ok, ko) => {
    const p = spawn("npx", ["next", "build"], { cwd: RACINE, env: ENV, stdio: "inherit" });
    p.on("exit", (c) => (c === 0 ? ok() : ko(new Error("build en échec"))));
  });

export async function demarrerWeb() {
  const p = spawn("npx", ["next", "start", "-p", String(PORTS.web), "-H", "127.0.0.1"], { cwd: RACINE, env: ENV, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let journal = "";
  p.stdout.on("data", (d) => (journal += d));
  p.stderr.on("data", (d) => (journal += d));
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORTS.web}/robots.txt`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
    if (i === 59) throw new Error("Le serveur ne répond pas\n" + journal);
  }
  return { arreter: () => { try { process.kill(-p.pid); } catch {} }, journal: () => journal };
}
