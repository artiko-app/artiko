-- Bibliothèque d'articles et de prestations réutilisables dans les devis et factures
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  designation text not null check (length(trim(designation)) > 0),
  unite text not null default 'u',
  prix_unitaire_cents bigint not null default 0 check (prix_unitaire_cents >= 0),
  tva_taux numeric(4,2) not null default 10 check (tva_taux in (0, 5.5, 10, 20)),
  created_at timestamptz not null default now()
);
create index if not exists articles_entreprise_idx on public.articles (entreprise_id, designation);
alter table public.articles enable row level security;
create policy art_gestion on public.articles for all
  using (public.peut(entreprise_id, 'devis')) with check (public.peut(entreprise_id, 'devis'));
