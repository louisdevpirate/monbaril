-- MonBaril — durcissement des tables d'origine (schéma public).
--
-- À relire puis exécuter par le fondateur : touche aux droits de la base
-- réelle. N'efface aucune donnée. Rejouable.
--
-- 1. Un utilisateur pouvait modifier sa propre ligne de profil, rôle compris.
-- 2. Les fonctions de stock, « security definer », étaient appelables par tous.
-- 3. Un client connecté pouvait insérer lui-même une commande déjà « payée ».
begin;

create or replace function public.proteger_role_profil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() est nul pour la clé de service et les migrations.
  if auth.uid() is not null
     and not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    if tg_op = 'INSERT' then
      new.role := 'user';
    elsif new.role is distinct from old.role then
      raise exception 'Le rôle ne peut pas être modifié';
    end if;
  end if;
  return new;
end $$;

do $$ begin
  if to_regclass('public.profiles') is not null then
    drop trigger if exists proteger_role on public.profiles;
    create trigger proteger_role before insert or update on public.profiles
      for each row execute function public.proteger_role_profil();
  end if;
end $$;

do $$ declare f record; begin
  for f in
    select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('reserve_stock','release_stock','confirm_order_stock','get_next_order_number')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

do $$ begin
  if to_regclass('public.orders') is not null then
    execute 'drop policy if exists "Users can create own orders" on public.orders';
  end if;
  if to_regclass('public.order_items') is not null then
    execute 'drop policy if exists "Users can create own order items" on public.order_items';
  end if;
end $$;

commit;
