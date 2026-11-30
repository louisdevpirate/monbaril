import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * Accès direct à Postgres (celui de Supabase) : les commandes, le journal et
 * la boîte d'envoi doivent changer dans UNE transaction, ce que l'API REST ne
 * permet pas. Le schéma « commerce » n'est atteignable que par ce chemin.
 */
const global_ = globalThis as unknown as { __mbPool?: Pool };

function pool(): Pool {
  if (global_.__mbPool) return global_.__mbPool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL n'est pas configurée");
  const local = /@?(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url) || url.includes("host=/");
  const ca = process.env.DATABASE_CA;
  global_.__mbPool = new Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: local ? false : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  });
  // Une connexion coupée au repos ne doit pas faire tomber le processus.
  global_.__mbPool.on("error", (e) => console.error("Postgres (repos):", e.message));
  return global_.__mbPool;
}

export type Tx = Pick<PoolClient, "query">;

export async function q<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query<T>(sql, params)).rows;
}

export async function un<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(sql, params))[0] ?? null;
}

export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
