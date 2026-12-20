-- Artiko : à la fin de l'essai (ou abonnement annulé / impayé), l'entreprise passe en lecture seule.
-- À exécuter APRÈS 0002_conformite.sql. Les données restent visibles et exportables.

create or replace function public.abonnement_actif(p_entreprise uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    (select not (a.statut in ('annule','impaye') or (a.statut = 'essai' and a.essai_fin < now()))
       from public.abonnements a where a.entreprise_id = p_entreprise),
    true)   -- pas d'abonnement trouvé : on ne bloque pas (cas de suppression en cascade)
$$;
revoke execute on function public.abonnement_actif(uuid) from public, anon;
grant execute on function public.abonnement_actif(uuid) to authenticated;

create or replace function public.bloquer_si_inactif()
returns trigger language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  if tg_table_name = 'document_lignes' then
    select d.entreprise_id into eid from public.documents d
      where d.id = coalesce(case when tg_op = 'DELETE' then old.document_id else new.document_id end, null);
  elsif tg_op = 'DELETE' then eid := old.entreprise_id;
  else eid := new.entreprise_id;
  end if;
  if eid is not null and not public.abonnement_actif(eid) then
    raise exception 'Abonnement inactif : votre espace est en lecture seule. Réactivez votre abonnement pour modifier vos données.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['clients','chantiers','planning','chantier_documents','documents','document_lignes',
                           'heures_jours','soldes_mensuels','materiel_signalements'] loop
    execute format('create trigger trg_lecture_seule before insert or update or delete on public.%I
                    for each row execute function public.bloquer_si_inactif()', t);
  end loop;
end $$;
