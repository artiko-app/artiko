-- Artiko : espace salarié. Photos de chantier, demandes d'absence / congé.
-- (La note du jour et le justificatif de repas utilisent les tables existantes : notifications et heures_jours.ticket_chemin.)

-- ───────────────────────── Photos de chantier ─────────────────────────
create table public.chantier_photos (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  chemin text not null,
  legende text,
  created_at timestamptz not null default now()
);
create index on public.chantier_photos (chantier_id, created_at desc);
alter table public.chantier_photos enable row level security;
create policy photo_patron on public.chantier_photos for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy photo_salarie_lecture on public.chantier_photos for select using (public.suis_sur_chantier(chantier_id));
create policy photo_salarie_ajout on public.chantier_photos for insert
  with check (membre_id = public.mon_membre(entreprise_id) and public.suis_sur_chantier(chantier_id));

-- ───────────────────────── Absences et congés ─────────────────────────
create table public.absences (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprises(id) on delete cascade,
  membre_id uuid not null references public.membres(id) on delete cascade,
  type text not null default 'conge' check (type in ('conge', 'absence')),
  debut date not null,
  fin date not null,
  motif text,
  statut text not null default 'demande' check (statut in ('demande', 'accepte', 'refuse')),
  created_at timestamptz not null default now(),
  check (fin >= debut)
);
create index on public.absences (entreprise_id, debut);
alter table public.absences enable row level security;
create policy abs_patron on public.absences for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));
create policy abs_salarie_lecture on public.absences for select using (membre_id = public.mon_membre(entreprise_id));
create policy abs_salarie_demande on public.absences for insert
  with check (membre_id = public.mon_membre(entreprise_id) and statut = 'demande');
create policy abs_salarie_annule on public.absences for delete
  using (membre_id = public.mon_membre(entreprise_id) and statut = 'demande');

create or replace function public.notifier_absence()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.membres;
begin
  select * into m from public.membres where id = new.membre_id;
  insert into public.notifications (entreprise_id, titre, corps)
  values (new.entreprise_id, case new.type when 'conge' then 'Demande de congé' else 'Absence signalée' end,
          m.prenom || ' ' || m.nom || ' : du ' || to_char(new.debut, 'DD/MM/YYYY') || ' au ' || to_char(new.fin, 'DD/MM/YYYY')
          || coalesce(' (' || nullif(new.motif, '') || ')', ''));
  return new;
end $$;
create trigger trg_notif_absence after insert on public.absences
  for each row execute function public.notifier_absence();

-- lecture seule si l'abonnement est inactif
create trigger trg_lecture_seule before insert or update or delete on public.chantier_photos
  for each row execute function public.bloquer_si_inactif();
create trigger trg_lecture_seule before insert or update or delete on public.absences
  for each row execute function public.bloquer_si_inactif();
