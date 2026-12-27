-- Matériel à prévoir par chantier (échafaudage, engins, outillage…), saisi par le patron.
-- Le patron et ceux qui ont le droit « chantiers » gèrent la liste ; les salariés affectés au chantier la lisent.
create table public.chantier_materiel (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  categorie text not null,
  designation text not null,
  quantite numeric(10,2) not null default 1 check (quantite >= 0),
  unite text,
  details jsonb not null default '{}'::jsonb,
  note text,
  created_at timestamptz not null default now()
);
create index on public.chantier_materiel (chantier_id);
create index on public.chantier_materiel (entreprise_id);
alter table public.chantier_materiel enable row level security;

create policy cmat_gestion on public.chantier_materiel for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
create policy cmat_lecture_gestion on public.chantier_materiel for select
  using (public.peut(entreprise_id, 'materiel'));
create policy cmat_salarie on public.chantier_materiel for select
  using (exists (select 1 from public.chantier_membres cm
                 where cm.chantier_id = chantier_materiel.chantier_id
                   and cm.membre_id = public.mon_membre(entreprise_id)));
