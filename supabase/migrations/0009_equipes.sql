-- Chefs d'équipe, ouvriers et intérimaires : chaque personne a une fonction et peut être rattachée à un chef.
alter table public.membres
  add column if not exists fonction text not null default 'ouvrier' check (fonction in ('ouvrier','chef','interimaire')),
  add column if not exists chef_id uuid references public.membres(id) on delete set null;
create index if not exists membres_chef_idx on public.membres (chef_id);
