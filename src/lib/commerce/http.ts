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

/** Une IPv6 domestique change d'adresse à volonté dans son /64 : on compte le réseau. */
function ip(req: Request): string {
  const brut = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!brut.includes(":") || brut.includes(".")) return brut;
  const [g, d = ""] = brut.split("::");
  const gauche = g ? g.split(":") : [];
  const droite = d ? d.split(":") : [];
  const plein = brut.includes("::") ? [...gauche, ...Array(Math.max(0, 8 - gauche.length - droite.length)).fill("0"), ...droite] : gauche;
  return plein.slice(0, 4).join(":");
}

/** Compteur à fenêtre fixe, partagé entre instances. L'IP n'est stockée que hachée. */
export const limiter = (req: Request, nom: string, max: number, fenetreSec: number, poids = 1) => compter(nom, ip(req), max, fenetreSec, poids);

/** Plafond par destinataire : nos formulaires ne servent pas à inonder un tiers. */
export const limiterDestinataire = (email: unknown, max = 8) =>
  typeof email === "string" ? compter("dest", email.trim().toLowerCase(), max, 3600) : Promise.resolve();

async function compter(nom: string, qui: string, max: number, fenetreSec: number, poids = 1) {
  const cle = `${nom}:${sha256(qui + (process.env.JWT_SECRET ?? "")).slice(0, 24)}`;
  const r = await un<{ compte: number }>(
    `insert into commerce.limites (cle, compte, expire_le)
     values ($1, $3::int, now() + make_interval(secs => $2))
     on conflict (cle) do update set
       compte = case when commerce.limites.expire_le < now() then $3::int else commerce.limites.compte + $3::int end,
       expire_le = case when commerce.limites.expire_le < now() then excluded.expire_le else commerce.limites.expire_le end
     returning compte`,
    [cle, fenetreSec, poids]
  );
  if (r && r.compte > max) throw new ErreurMetier(429, "Trop de demandes. Patientez quelques minutes.");
}

export async function lireJson(req: Request, max = 700_000): Promise<unknown> {
  const t = await req.text();
  if (t.length > max) throw new ErreurMetier(413, "Requête trop volumineuse.");
  // Postgres refuse le caractère nul : une réclamation ne doit pas s'y perdre.
  return JSON.parse(t.replace(/\\u0000/g, ""));
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
