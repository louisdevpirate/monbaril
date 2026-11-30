import "server-only";
import { NextResponse } from "next/server";
import { sha256 } from "./jetons";
import { un } from "./db";

export class ErreurMetier extends Error {
  constructor(
    public statut: number,
    message: string,
    public extra: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

export const erreur = (statut: number, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ erreur: message, ...extra }, { status: statut });

/** Enveloppe commune : une erreur métier se dit, une erreur interne se tait. */
export function route<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ErreurMetier) return erreur(e.statut, e.message, e.extra);
      if (e instanceof SyntaxError) return erreur(400, "Requête illisible.");
      console.error(`[${req.method} ${new URL(req.url).pathname}]`, e instanceof Error ? e.message : e);
      return erreur(500, "Une erreur est survenue. Réessayez dans un instant ou écrivez à contact@monbaril.fr.");
    }
  };
}

const ip = (req: Request) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

/** Compteur à fenêtre fixe, partagé entre instances. L'IP n'est stockée que hachée. */
export async function limiter(req: Request, nom: string, max: number, fenetreSec: number) {
  const cle = `${nom}:${sha256(ip(req) + (process.env.JWT_SECRET ?? "")).slice(0, 24)}`;
  const r = await un<{ compte: number }>(
    `insert into commerce.limites (cle, compte, expire_le)
     values ($1, 1, now() + make_interval(secs => $2))
     on conflict (cle) do update set
       compte = case when commerce.limites.expire_le < now() then 1 else commerce.limites.compte + 1 end,
       expire_le = case when commerce.limites.expire_le < now() then excluded.expire_le else commerce.limites.expire_le end
     returning compte`,
    [cle, fenetreSec]
  );
  if (r && r.compte > max) throw new ErreurMetier(429, "Trop de demandes. Patientez quelques minutes.");
}

export async function lireJson(req: Request, max = 700_000): Promise<unknown> {
  const t = await req.text();
  if (t.length > max) throw new ErreurMetier(413, "Requête trop volumineuse.");
  return JSON.parse(t);
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
