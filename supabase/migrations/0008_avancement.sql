-- Avancement d'un chantier : le salarié affecté indique où il en est, le patron le voit.
create table public.chantier_avancement (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  pourcentage int not null check (pourcentage between 0 and 100),
  commentaire text,
  created_at timestamptz not null default now()
);
create index on public.chantier_avancement (chantier_id, created_at desc);
alter table public.chantier_avancement enable row level security;
create policy av_patron on public.chantier_avancement for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy av_salarie_lecture on public.chantier_avancement for select using (public.suis_sur_chantier(chantier_id));
create policy av_salarie_ajout on public.chantier_avancement for insert
  with check (membre_id = public.mon_membre(entreprise_id) and public.suis_sur_chantier(chantier_id));

create or replace function public.notifier_avancement()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.membres; c public.chantiers;
begin
  select * into m from public.membres where id = new.membre_id;
  select * into c from public.chantiers where id = new.chantier_id;
  insert into public.notifications (entreprise_id, titre, corps)
  values (new.entreprise_id, 'Avancement : ' || c.nom,
          m.prenom || ' ' || m.nom || ' : ' || new.pourcentage || ' %' || coalesce(' — ' || nullif(new.commentaire, ''), ''));
  return new;
end $$;
create trigger trg_notif_avancement after insert on public.chantier_avancement
  for each row execute function public.notifier_avancement();
create trigger trg_lecture_seule before insert or update or delete on public.chantier_avancement
  for each row execute function public.bloquer_si_inactif();
