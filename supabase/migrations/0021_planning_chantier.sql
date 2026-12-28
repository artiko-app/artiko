-- Planning jour par jour d'un chantier (ex. lundi : coulage béton) + dates facultatives sur le matériel à prévoir.
alter table public.chantier_materiel
  add column date_debut date,
  add column date_fin date,
  add constraint cmat_dates check (date_fin is null or date_debut is null or date_fin >= date_debut);

create table public.chantier_taches (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  jour date not null,
  titre text not null check (length(btrim(titre)) > 0),
  note text,
  created_at timestamptz not null default now()
);
create index on public.chantier_taches (chantier_id, jour);
create index on public.chantier_taches (entreprise_id);
alter table public.chantier_taches enable row level security;

create policy ctach_gestion on public.chantier_taches for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
create policy ctach_salarie on public.chantier_taches for select
  using (exists (select 1 from public.chantier_membres cm
                 where cm.chantier_id = chantier_taches.chantier_id
                   and cm.membre_id = public.mon_membre(entreprise_id)));
