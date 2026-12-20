-- Équipes nommées (Équipe 1, Équipe 2…) : le patron range ses salariés dedans.
create table public.equipes (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  nom text not null,
  created_at timestamptz not null default now()
);
create index on public.equipes (entreprise_id);
alter table public.equipes enable row level security;
create policy eq_lecture on public.equipes for select using (entreprise_id in (select public.mes_entreprises()));
create policy eq_patron on public.equipes for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create trigger trg_lecture_seule before insert or update or delete on public.equipes
  for each row execute function public.bloquer_si_inactif();

alter table public.membres add column equipe_id uuid references public.equipes(id) on delete set null;

-- Reprise de l'existant : une équipe par chef d'équipe, avec ses salariés
do $$
declare c record; e uuid;
begin
  for c in select m.id, m.entreprise_id, row_number() over (partition by m.entreprise_id order by m.created_at) as n
           from public.membres m where m.fonction = 'chef' and m.actif loop
    insert into public.equipes (entreprise_id, nom) values (c.entreprise_id, 'Équipe ' || c.n) returning id into e;
    update public.membres set equipe_id = e where id = c.id or chef_id = c.id;
  end loop;
end $$;
