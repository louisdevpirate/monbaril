import { NextResponse } from "next/server";
import { q } from "@/lib/commerce/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ErreurMetier, route } from "@/lib/commerce/http";
import { lienSuivi } from "@/lib/commerce/jetons";
import { ETAT_LABEL, type Etat } from "@/lib/commerce/etats";

/** Commandes d'un compte connecté, par adresse e-mail VÉRIFIÉE. */
export const GET = route(async () => {
  const sb = await createSupabaseServerClient();
  const { data } = await sb.auth.getUser();
  const u = data.user;
  if (!u?.email || !u.email_confirmed_at) throw new ErreurMetier(401, "Connectez-vous.");
  const l = await q<{ id: string; numero: string; etat: Etat; total: number; cree_le: Date }>(
    `select id, numero, etat, total, cree_le from commerce.commandes where lower(email)=lower($1) order by cree_le desc limit 50`,
    [u.email]
  );
  return NextResponse.json(l.map((c) => ({ numero: c.numero, etat: ETAT_LABEL[c.etat], total: c.total, date: c.cree_le, suivi: lienSuivi(c.id) })));
});
