-- MonBaril — noyau commerce.
--
-- Tout vit dans le schéma « commerce », que l'API REST de Supabase n'expose
-- pas : ces tables ne sont atteignables que par le serveur, via DATABASE_URL.
-- Aucune table existante n'est modifiée. Rejouable sans effet de bord.
begin;

create schema if not exists commerce;
revoke all on schema commerce from public;

create sequence if not exists commerce.seq_commande start 1;
create sequence if not exists commerce.seq_devis start 1;
create sequence if not exists commerce.seq_ticket start 1;

-- Numérotation de facture SANS TROU : une ligne verrouillée, pas une séquence.
create table if not exists commerce.compteurs (
  cle text primary key,
  n int not null default 0
);

-- ── Fichiers clients ────────────────────────────────────────────────────────
create table if not exists commerce.fichiers (
  id uuid primary key default gen_random_uuid(),
  mime text not null check (mime in ('image/png','image/jpeg','image/webp')),
  largeur_px int not null check (largeur_px > 0),
  hauteur_px int not null check (hauteur_px > 0),
  taille int not null,
  sha256 text not null,
  contenu bytea not null,
  utilise boolean not null default false,
  cree_le timestamptz not null default now()
);

-- ── Configurations : immuables ──────────────────────────────────────────────
create table if not exists commerce.configurations (
  id uuid primary key default gen_random_uuid(),
  version int not null,
  offre text not null check (offre in ('monochrome','signature','custom')),
  donnees jsonb not null,
  empreinte text not null,
  prix_unitaire int not null check (prix_unitaire > 0),
  libelle text not null,
  avertissements jsonb not null default '[]',
  apercu bytea,
  cree_le timestamptz not null default now()
);

create or replace function commerce.refuser_modification() returns trigger
language plpgsql as $$ begin
  -- Seule la purge légale (durées de conservation, effacement RGPD) passe outre,
  -- dans sa propre transaction.
  if current_setting('commerce.purge', true) = '1' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  raise exception 'Enregistrement immuable (%)', tg_table_name;
end $$;

drop trigger if exists configurations_immuables on commerce.configurations;
create trigger configurations_immuables before update on commerce.configurations
  for each row execute function commerce.refuser_modification();

-- ── Commandes ───────────────────────────────────────────────────────────────
create table if not exists commerce.commandes (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  cle_idempotence uuid not null unique,
  empreinte_demande text not null,
  type text not null default 'boutique' check (type in ('boutique','entreprise')),
  etat text not null default 'attente_paiement' check (etat in (
    'attente_paiement','payee','informations_manquantes',
    'attente_validation_graphique','prete_fabrication','en_fabrication',
    'controle_qualite','prete_remise','remise','cloturee','incident','annulee')),
  email text not null,
  nom text not null,
  telephone text,
  entreprise text,
  mode_remise text not null check (mode_remise in ('retrait','livraison')),
  code_postal text not null,
  commune text not null,
  adresse text,
  total_articles int not null check (total_articles > 0),
  frais int not null default 0 check (frais >= 0),
  total int not null check (total > 0),
  consentements jsonb not null default '{}',
  stripe_session_id text unique,
  stripe_session_url text,
  stripe_paiement_id text,
  tentatives_paiement int not null default 0,
  paiement_expire timestamptz,
  montant_encaisse int,
  montant_rembourse int not null default 0,
  facture_numero text unique,
  retractation_le timestamptz,
  bat_envoye_le timestamptz,
  bat_approuve_le timestamptz,
  paye_le timestamptz,
  remise_le timestamptz,
  avis_demande_le timestamptz,
  couts_reels jsonb,
  note_interne text,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists commandes_etat on commerce.commandes (etat, cree_le);
create index if not exists commandes_email on commerce.commandes (lower(email));

create table if not exists commerce.lignes (
  id uuid primary key default gen_random_uuid(),
  commande_id uuid not null references commerce.commandes(id),
  configuration_id uuid not null references commerce.configurations(id),
  offre text not null,
  libelle text not null,
  quantite int not null check (quantite > 0),
  prix_unitaire int not null check (prix_unitaire > 0)
);
create index if not exists lignes_commande on commerce.lignes (commande_id);

-- Journal : on ajoute, on ne réécrit jamais.
create table if not exists commerce.evenements (
  id bigint generated always as identity primary key,
  commande_id uuid not null references commerce.commandes(id),
  type text not null,
  etat_de text,
  etat_vers text,
  acteur text not null,
  details jsonb not null default '{}',
  le timestamptz not null default now()
);
create index if not exists evenements_commande on commerce.evenements (commande_id, id);
drop trigger if exists evenements_immuables on commerce.evenements;
create trigger evenements_immuables before update or delete on commerce.evenements
  for each row execute function commerce.refuser_modification();

-- Factures et avoirs : instantanés figés, jamais recalculés.
create table if not exists commerce.factures (
  numero text primary key,
  commande_id uuid not null references commerce.commandes(id),
  type text not null check (type in ('facture','avoir')),
  donnees jsonb not null,
  emise_le timestamptz not null default now()
);
create index if not exists factures_commande on commerce.factures (commande_id);
drop trigger if exists factures_immuables on commerce.factures;
create trigger factures_immuables before update or delete on commerce.factures
  for each row execute function commerce.refuser_modification();

-- Une ligne par événement Stripe : la clé primaire est l'idempotence.
create table if not exists commerce.evenements_stripe (
  id text primary key,
  type text not null,
  resultat text,
  recu_le timestamptz not null default now()
);

-- ── Boîte d'envoi : un e-mail naît dans la même transaction que son motif ──
create table if not exists commerce.emails (
  id uuid primary key default gen_random_uuid(),
  cle text not null unique,
  destinataire text not null,
  sujet text not null,
  html text not null,
  texte text not null,
  repondre_a text,
  commande_id uuid references commerce.commandes(id),
  -- « impayee » : ne part que si la commande attend toujours son paiement.
  condition text check (condition in ('impayee')),
  etat text not null default 'a_envoyer' check (etat in ('a_envoyer','envoi','envoye','abandon','sans_objet')),
  tentatives int not null default 0,
  prochain_essai timestamptz not null default now(),
  erreur text,
  envoye_le timestamptz,
  cree_le timestamptz not null default now()
);
create index if not exists emails_a_envoyer on commerce.emails (prochain_essai) where etat in ('a_envoyer','envoi');

-- ── SAV ─────────────────────────────────────────────────────────────────────
create table if not exists commerce.tickets (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  cle_idempotence uuid unique,
  email text not null,
  nom text not null,
  commande_id uuid references commerce.commandes(id),
  categorie text not null,
  sujet text not null,
  etat text not null default 'ouvert' check (etat in ('ouvert','attente_client','escalade','resolu')),
  motif_escalade text,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists tickets_etat on commerce.tickets (etat, maj_le);

create table if not exists commerce.messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references commerce.tickets(id),
  auteur text not null check (auteur in ('client','systeme','equipe')),
  contenu text not null,
  le timestamptz not null default now()
);
create index if not exists messages_ticket on commerce.messages (ticket_id, id);

-- ── Devis Entreprise ────────────────────────────────────────────────────────
create table if not exists commerce.devis (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  entreprise text not null,
  nom text not null,
  email text not null,
  telephone text,
  secteur text not null,
  quantite int not null check (quantite > 0),
  usage_prevu text,
  ral text,
  logo boolean not null default false,
  echeance text,
  commune text,
  contraintes text,
  message text,
  chiffrage jsonb not null,
  manquants jsonb not null default '[]',
  etat text not null default 'a_traiter' check (etat in
    ('a_traiter','proposition_envoyee','sur_devis','accepte','refuse','opposition','clos')),
  relances int not null default 0,
  derniere_relance timestamptz,
  commande_id uuid references commerce.commandes(id),
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
-- Une demande commence par une quantité et une adresse : société, nom et
-- activité arrivent à la seconde étape du formulaire, ou jamais.
alter table commerce.devis alter column entreprise drop not null, alter column nom drop not null, alter column secteur drop not null;

-- ── Prospection ─────────────────────────────────────────────────────────────
create table if not exists commerce.prospects (
  id uuid primary key default gen_random_uuid(),
  entreprise text not null,
  secteur text not null,
  commune text not null,
  adresse text,
  site text,
  contact text,
  source text,
  qualification text,
  proposition text,
  score int,
  priorite text,
  statut text not null default 'a_contacter' check (statut in
    ('a_contacter','contacte','reponse_positive','renseignements','devis',
     'commande_potentielle','refus','opposition','cloture')),
  prochaine_action text,
  prochaine_date date,
  relances int not null default 0,
  note text,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  unique (entreprise, commune)
);

create table if not exists commerce.liste_attente (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_postal text not null,
  commune text,
  cree_le timestamptz not null default now(),
  unique (email, code_postal)
);

-- ── Incidents techniques ou commerciaux à traiter par un humain ────────────
create table if not exists commerce.incidents (
  id bigint generated always as identity primary key,
  cle text not null unique,
  gravite text not null check (gravite in ('info','attention','critique')),
  titre text not null,
  details jsonb not null default '{}',
  commande_id uuid references commerce.commandes(id),
  resolu_le timestamptz,
  cree_le timestamptz not null default now()
);

create table if not exists commerce.limites (
  cle text primary key,
  compte int not null,
  expire_le timestamptz not null
);

-- Effacement RGPD à la demande d'une personne. Les commandes payées et leurs
-- factures restent (obligation comptable de dix ans) ; les échanges disparaissent.
create or replace function commerce.effacer_echanges(p_email text) returns void
language plpgsql as $$
begin
  perform set_config('commerce.purge', '1', true);
  delete from commerce.messages where ticket_id in (select id from commerce.tickets where lower(email)=lower(p_email));
  delete from commerce.tickets where lower(email)=lower(p_email);
  delete from commerce.devis where lower(email)=lower(p_email) and commande_id is null;
  delete from commerce.liste_attente where lower(email)=lower(p_email);
  delete from commerce.emails where lower(destinataire)=lower(p_email);
  update commerce.evenements e set details = e.details - 'message'
    from commerce.commandes c where c.id=e.commande_id and lower(c.email)=lower(p_email) and e.details ? 'message';
  perform set_config('commerce.purge', '0', true);
end $$;

-- Ceinture et bretelles : même si le schéma était exposé un jour par erreur,
-- RLS sans politique refuse tout accès anonyme ou authentifié.
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'commerce' loop
    execute format('alter table commerce.%I enable row level security', t.tablename);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on schema commerce from anon, authenticated;
    revoke all on all tables in schema commerce from anon, authenticated;
  end if;
end $$;

commit;
