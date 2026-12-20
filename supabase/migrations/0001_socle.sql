-- Artiko : socle multi-entreprises pour le BTP
-- Chaque entreprise (tenant) est isolée par RLS. Rôles : patron / salarie.
-- Les salariés ne voient jamais devis, factures ni abonnement.

create extension if not exists pgcrypto;

-- ───────────────────────── Formules d'abonnement ─────────────────────────
create table public.plans (
  code text primary key,
  nom text not null,
  min_salaries int not null,            -- borne basse du palier (information)
  max_salaries int not null,            -- borne haute : salariés actifs hors patron
  prix_mensuel_cents int not null,      -- TTC
  prix_annuel_cents int not null,       -- TTC, ~16 % de moins que 12 mois
  stripe_price_mensuel text,            -- à renseigner après création dans Stripe
  stripe_price_annuel text,
  ordre int not null default 0,
  actif boolean not null default true
);

-- Toutes les fonctionnalités dans tous les paliers : seul le nombre de salariés change.
insert into public.plans (code, nom, min_salaries, max_salaries, prix_mensuel_cents, prix_annuel_cents, ordre) values
  ('palier_1', '1 à 5 salariés',     1,   5,   900,   9000, 1),
  ('palier_2', '6 à 20 salariés',    6,  20,  1900,  19000, 2),
  ('palier_3', '21 à 50 salariés',  21,  50,  3900,  39000, 3),
  ('palier_4', '51 à 100 salariés', 51, 100,  6900,  69000, 4),
  ('palier_5', '101 à 250 salariés',101,250, 12900, 129000, 5),
  ('palier_6', '251 à 500 salariés',251,500, 24900, 249000, 6);

-- ───────────────────────── Entreprises & membres ─────────────────────────
create table public.entreprises (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  siret text,
  tva_numero text,
  adresse text,
  code_postal text,
  ville text,
  telephone text,
  email text,
  created_at timestamptz not null default now()
);

create table public.abonnements (
  entreprise_id uuid primary key references public.entreprises(id) on delete cascade,
  plan_code text not null references public.plans(code) default 'palier_1',
  periodicite text not null default 'mensuel' check (periodicite in ('mensuel','annuel')),
  statut text not null default 'essai'
    check (statut in ('essai','actif','impaye','annule')),
  essai_fin timestamptz not null default (now() + interval '14 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  periode_fin timestamptz,
  updated_at timestamptz not null default now()
);

create table public.membres (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  role text not null check (role in ('patron','salarie')),
  prenom text not null default '',
  nom text not null default '',
  email text,
  telephone text,
  poste text,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  unique (entreprise_id, user_id)
);
create index on public.membres (user_id);
create index on public.membres (entreprise_id);

create table public.invitations (
  code text primary key default encode(gen_random_bytes(5), 'hex'),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  membre_id uuid references public.membres(id) on delete cascade, -- fiche pré-créée par le patron
  expire_le timestamptz not null default (now() + interval '7 days'),
  utilisee boolean not null default false
);

-- ───────────────────────── Fonctions d'appartenance ─────────────────────────
create or replace function public.mes_entreprises()
returns setof uuid language sql stable security definer set search_path = public as $$
  select entreprise_id from public.membres where user_id = auth.uid() and actif
$$;

create or replace function public.suis_patron(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membres
                 where user_id = auth.uid() and entreprise_id = eid and role = 'patron' and actif)
$$;

create or replace function public.mon_membre(eid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.membres where user_id = auth.uid() and entreprise_id = eid and actif limit 1
$$;

-- ───────────────────────── Palier automatique selon le nombre de salariés ─────────────────────────
create or replace function public.verifier_limite_salaries()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  nb int; st text; fin timestamptz; maxi int;
begin
  if new.role <> 'salarie' or not new.actif then return new; end if;
  select a.statut, a.essai_fin into st, fin from public.abonnements a where a.entreprise_id = new.entreprise_id;
  if st in ('annule','impaye') or (st = 'essai' and fin < now()) then
    raise exception 'Abonnement inactif : réactivez-le pour ajouter des salariés.' using errcode = 'P0001';
  end if;
  select max(max_salaries) into maxi from public.plans where actif;
  select count(*) into nb from public.membres
    where entreprise_id = new.entreprise_id and role = 'salarie' and actif and id is distinct from new.id;
  if nb >= maxi then
    raise exception 'Maximum de % salariés atteint. Contactez-nous pour une offre sur mesure.', maxi using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger trg_limite_salaries
  before insert or update of actif, role on public.membres
  for each row execute function public.verifier_limite_salaries();

-- Après chaque changement d'effectif : le palier s'ajuste (à la hausse comme à la baisse).
-- La facturation Stripe suivra ce palier (webhook / mise à jour d'abonnement).
create or replace function public.recalculer_palier()
returns trigger language plpgsql security definer set search_path = public as $$
declare eid uuid; nb int; code_p text;
begin
  eid := coalesce(new.entreprise_id, old.entreprise_id);
  select count(*) into nb from public.membres where entreprise_id = eid and role = 'salarie' and actif;
  select code into code_p from public.plans where actif and max_salaries >= greatest(nb, 1) order by max_salaries limit 1;
  if code_p is not null then
    update public.abonnements set plan_code = code_p, updated_at = now()
      where entreprise_id = eid and plan_code is distinct from code_p;
  end if;
  return null;
end $$;

create trigger trg_recalcul_palier
  after insert or update of actif, role or delete on public.membres
  for each row execute function public.recalculer_palier();

-- ───────────────────────── Création d'entreprise / invitation ─────────────────────────
create or replace function public.creer_entreprise(p_nom text, p_prenom text, p_nom_patron text)
returns uuid language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into public.entreprises (nom, email)
    values (p_nom, (select email from auth.users where id = auth.uid()))
    returning id into eid;
  insert into public.abonnements (entreprise_id) values (eid);
  insert into public.membres (entreprise_id, user_id, role, prenom, nom, email)
    values (eid, auth.uid(), 'patron', p_prenom, p_nom_patron,
            (select email from auth.users where id = auth.uid()));
  return eid;
end $$;

create or replace function public.inviter_salarie(p_entreprise uuid, p_prenom text, p_nom text, p_poste text)
returns text language plpgsql security definer set search_path = public as $$
declare mid uuid; c text;
begin
  if not public.suis_patron(p_entreprise) then raise exception 'Réservé au patron'; end if;
  insert into public.membres (entreprise_id, role, prenom, nom, poste)
    values (p_entreprise, 'salarie', p_prenom, p_nom, p_poste) returning id into mid;
  insert into public.invitations (entreprise_id, membre_id) values (p_entreprise, mid) returning code into c;
  return c;
end $$;

create or replace function public.rejoindre_entreprise(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.invitations;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into inv from public.invitations
    where code = lower(trim(p_code)) and not utilisee and expire_le > now() for update;
  if not found then raise exception 'Code invalide ou expiré'; end if;
  update public.membres set user_id = auth.uid(),
         email = (select email from auth.users where id = auth.uid())
    where id = inv.membre_id and user_id is null;
  if not found then raise exception 'Code déjà utilisé'; end if;
  update public.invitations set utilisee = true where code = inv.code;
  return inv.entreprise_id;
end $$;

-- ───────────────────────── Clients & chantiers ─────────────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  type text not null default 'particulier' check (type in ('particulier','professionnel')),
  nom text not null,
  email text, telephone text, adresse text, code_postal text, ville text,
  siret text, notes text,
  created_at timestamptz not null default now()
);
create index on public.clients (entreprise_id);

create table public.chantiers (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  nom text not null,
  adresse text, code_postal text, ville text,
  statut text not null default 'a_planifier'
    check (statut in ('a_planifier','en_cours','termine','annule')),
  date_debut date, date_fin date,
  budget_cents bigint,
  description text,
  created_at timestamptz not null default now()
);
create index on public.chantiers (entreprise_id);

create table public.chantier_membres (
  chantier_id uuid references public.chantiers(id) on delete cascade,
  membre_id uuid references public.membres(id) on delete cascade,
  primary key (chantier_id, membre_id)
);

create table public.planning (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  jour date not null,
  note text,
  unique (chantier_id, membre_id, jour)
);
create index on public.planning (entreprise_id, jour);

create table public.chantier_documents (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  nom text not null,
  chemin text not null,            -- chemin dans le bucket « documents »
  created_at timestamptz not null default now()
);

-- ───────────────────────── Devis / factures (patron uniquement) ─────────────────────────
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  type text not null check (type in ('devis','facture','avoir')),
  numero text not null,
  client_id uuid references public.clients(id) on delete set null,
  chantier_id uuid references public.chantiers(id) on delete set null,
  statut text not null default 'brouillon'
    check (statut in ('brouillon','envoye','accepte','refuse','paye','annule')),
  date_emission date not null default current_date,
  date_echeance date,
  objet text,
  mentions text,
  created_at timestamptz not null default now(),
  unique (entreprise_id, type, numero)
);

create table public.document_lignes (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  ordre int not null default 0,
  designation text not null,
  quantite numeric(12,3) not null default 1,
  unite text not null default 'u',
  prix_unitaire_cents bigint not null default 0,
  tva_taux numeric(4,2) not null default 10 check (tva_taux in (0, 5.5, 10, 20))
);

-- ───────────────────────── Heures (modèle feuille d'heures papier) ─────────────────────────
create table public.heures_jours (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  jour date not null,
  chantier_id uuid references public.chantiers(id) on delete set null,
  statut_jour text not null default 'present' check (statut_jour in ('present','absent','conge')),
  debut time, pause_minutes int not null default 0, fin time,
  minutes_travaillees int not null default 0,
  repas boolean not null default false,
  ticket_chemin text,
  validation text not null default 'dec' check (validation in ('dec','fait')),
  created_at timestamptz not null default now(),
  unique (membre_id, jour)
);
create index on public.heures_jours (entreprise_id, jour);

create table public.soldes_mensuels (
  membre_id uuid references public.membres(id) on delete cascade,
  mois date,                                  -- 1er jour du mois
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  solde_heures_minutes int not null default 0,
  conges_acquis numeric(5,1) not null default 0,
  conges_pris numeric(5,1) not null default 0,
  primary key (membre_id, mois)
);

-- Seul le patron peut passer « dec » → « fait » et modifier une journée validée.
create or replace function public.proteger_validation_heures()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.validation = 'fait' and not public.suis_patron(new.entreprise_id) then
      new.validation := 'dec';
    end if;
  else
    if not public.suis_patron(new.entreprise_id) then
      if old.validation = 'fait' then
        raise exception 'Journée déjà validée par le patron';
      end if;
      new.validation := old.validation;
    end if;
  end if;
  return new;
end $$;
create trigger trg_validation_heures before insert or update on public.heures_jours
  for each row execute function public.proteger_validation_heures();

-- ───────────────────────── Matériel & notifications ─────────────────────────
create table public.materiel_signalements (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  chantier_id uuid references public.chantiers(id) on delete set null,
  description text not null,
  urgent boolean not null default false,
  traite boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  titre text not null,
  corps text,
  lue boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.notifier_materiel()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (entreprise_id, titre, corps)
  values (new.entreprise_id,
          case when new.urgent then 'Matériel manquant (urgent)' else 'Matériel manquant' end,
          new.description);
  return new;
end $$;
create trigger trg_notif_materiel after insert on public.materiel_signalements
  for each row execute function public.notifier_materiel();

-- ───────────────────────── RLS ─────────────────────────
alter table public.plans enable row level security;
alter table public.entreprises enable row level security;
alter table public.abonnements enable row level security;
alter table public.membres enable row level security;
alter table public.invitations enable row level security;
alter table public.clients enable row level security;
alter table public.chantiers enable row level security;
alter table public.chantier_membres enable row level security;
alter table public.planning enable row level security;
alter table public.chantier_documents enable row level security;
alter table public.documents enable row level security;
alter table public.document_lignes enable row level security;
alter table public.heures_jours enable row level security;
alter table public.soldes_mensuels enable row level security;
alter table public.materiel_signalements enable row level security;
alter table public.notifications enable row level security;

create policy plans_lecture on public.plans for select using (true);

create policy ent_lecture on public.entreprises for select using (id in (select public.mes_entreprises()));
create policy ent_maj on public.entreprises for update using (public.suis_patron(id));

-- Abonnement : patron uniquement (écriture réservée au serveur / webhook Stripe)
create policy abo_lecture on public.abonnements for select using (public.suis_patron(entreprise_id));

create policy mem_lecture on public.membres for select using (entreprise_id in (select public.mes_entreprises()));
create policy mem_patron on public.membres for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));

create policy inv_patron on public.invitations for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));

-- Tables réservées au patron
create policy cli_patron on public.clients for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy doc_patron on public.documents for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy lig_patron on public.document_lignes for all
  using (exists (select 1 from public.documents d where d.id = document_id and public.suis_patron(d.entreprise_id)))
  with check (exists (select 1 from public.documents d where d.id = document_id and public.suis_patron(d.entreprise_id)));
create policy notif_patron on public.notifications for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
-- Un salarié peut notifier son patron (ex. semaine d'heures complète), sans pouvoir lire les notifications
create policy notif_salarie_envoi on public.notifications for insert
  with check (entreprise_id in (select public.mes_entreprises()));

-- Chantiers : patron voit tout ; salarié voit ceux qui lui sont assignés
create policy ch_patron on public.chantiers for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy ch_salarie on public.chantiers for select
  using (exists (select 1 from public.chantier_membres cm
                 where cm.chantier_id = id and cm.membre_id = public.mon_membre(entreprise_id)));

create policy chm_patron on public.chantier_membres for all
  using (exists (select 1 from public.chantiers c where c.id = chantier_id and public.suis_patron(c.entreprise_id)))
  with check (exists (select 1 from public.chantiers c where c.id = chantier_id and public.suis_patron(c.entreprise_id)));
create policy chm_salarie on public.chantier_membres for select
  using (membre_id in (select id from public.membres where user_id = auth.uid()));

create policy plan_patron on public.planning for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy plan_salarie on public.planning for select
  using (membre_id = public.mon_membre(entreprise_id));

create policy cdoc_patron on public.chantier_documents for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy cdoc_salarie on public.chantier_documents for select
  using (exists (select 1 from public.chantier_membres cm
                 where cm.chantier_id = chantier_documents.chantier_id
                   and cm.membre_id = public.mon_membre(entreprise_id)));

-- Heures : le salarié gère les siennes ; le patron voit et valide tout
create policy h_patron on public.heures_jours for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy h_salarie_lecture on public.heures_jours for select
  using (membre_id = public.mon_membre(entreprise_id));
create policy h_salarie_ecriture on public.heures_jours for insert
  with check (membre_id = public.mon_membre(entreprise_id));
create policy h_salarie_maj on public.heures_jours for update
  using (membre_id = public.mon_membre(entreprise_id))
  with check (membre_id = public.mon_membre(entreprise_id));

create policy s_patron on public.soldes_mensuels for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy s_salarie on public.soldes_mensuels for select
  using (membre_id = public.mon_membre(entreprise_id));

create policy mat_patron on public.materiel_signalements for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy mat_salarie_lecture on public.materiel_signalements for select
  using (membre_id = public.mon_membre(entreprise_id));
create policy mat_salarie_ecriture on public.materiel_signalements for insert
  with check (membre_id = public.mon_membre(entreprise_id));

-- Fonctions réservées aux utilisateurs connectés
revoke execute on function public.creer_entreprise(text,text,text) from public, anon;
revoke execute on function public.inviter_salarie(uuid,text,text,text) from public, anon;
revoke execute on function public.rejoindre_entreprise(text) from public, anon;
grant execute on function public.creer_entreprise(text,text,text) to authenticated;
grant execute on function public.inviter_salarie(uuid,text,text,text) to authenticated;
grant execute on function public.rejoindre_entreprise(text) to authenticated;

-- Stockage privé : bucket « documents » (plans, photos, tickets), dossier = id entreprise
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
  on conflict do nothing;

create policy stockage_lecture on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1]::uuid in (select public.mes_entreprises()));
create policy stockage_ecriture on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1]::uuid in (select public.mes_entreprises()));
create policy stockage_patron_suppr on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.suis_patron((storage.foldername(name))[1]::uuid));
