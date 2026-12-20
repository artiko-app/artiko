-- Absences : journée entière, matin, après-midi ou quelques heures
alter table public.absences
  add column moment text not null default 'jour' check (moment in ('jour', 'matin', 'apres_midi', 'heures')),
  add column heure_debut time,
  add column heure_fin time;
alter table public.absences add constraint absences_moment_coherent check (
  (moment = 'jour') or (fin = debut and (moment <> 'heures' or (heure_debut is not null and heure_fin is not null and heure_fin > heure_debut)))
);

create or replace function public.notifier_absence()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.membres; quand text;
begin
  select * into m from public.membres where id = new.membre_id;
  quand := case new.moment
    when 'matin' then 'le ' || to_char(new.debut, 'DD/MM/YYYY') || ', le matin'
    when 'apres_midi' then 'le ' || to_char(new.debut, 'DD/MM/YYYY') || ', l''après-midi'
    when 'heures' then 'le ' || to_char(new.debut, 'DD/MM/YYYY') || ' de ' || to_char(new.heure_debut, 'HH24:MI') || ' à ' || to_char(new.heure_fin, 'HH24:MI')
    else 'du ' || to_char(new.debut, 'DD/MM/YYYY') || ' au ' || to_char(new.fin, 'DD/MM/YYYY') end;
  insert into public.notifications (entreprise_id, titre, corps)
  values (new.entreprise_id, case new.type when 'conge' then 'Demande de congé' else 'Absence signalée' end,
          m.prenom || ' ' || m.nom || ' : ' || quand || coalesce(' (' || nullif(new.motif, '') || ')', ''));
  return new;
end $$;

-- Matériel manquant : photos et vidéos (chemins dans le bucket « documents »)
alter table public.materiel_signalements add column medias text[] not null default '{}';
