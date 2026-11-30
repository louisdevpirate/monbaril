import { NextResponse } from "next/server";
import { z } from "zod";
import { q } from "@/lib/commerce/db";
import { ErreurMetier, limiter, lireJson, route } from "@/lib/commerce/http";

export const POST = route(async (req: Request) => {
  await limiter(req, "attente", 6, 3600);
  const d = z
    .object({ email: z.string().trim().toLowerCase().email().max(254), codePostal: z.string().regex(/^\d{5}$/), commune: z.string().max(80).optional() })
    .safeParse(await lireJson(req, 2_000));
  if (!d.success) throw new ErreurMetier(422, "E-mail ou code postal invalide.");
  await q(`insert into commerce.liste_attente (email, code_postal, commune) values ($1,$2,$3) on conflict do nothing`, [d.data.email, d.data.codePostal, d.data.commune ?? null]);
  return NextResponse.json({ ok: true }, { status: 201 });
});
