-- Artiko : comptes « Assistant » (secrétaire, conducteur de travaux…) avec des droits choisis par le patron.
-- Droits possibles : chantiers, devis (devis, factures, clients), equipe, heures, absences, materiel, comptabilite.
-- Le patron garde seul : l'abonnement, « Mon entreprise » et la gestion des assistants.

alter table public.membres drop constraint if exists membres_role_check;
alter table public.membres add constraint membres_role_check check (role in ('patron','salarie','assistant'));
alter table public.membres add column if not exists droits text[] not null default '{}';
alter table public.membres drop constraint if exists membres_droits_valides;
alter table public.membres add constraint membres_droits_valides
  check (droits <@ array['chantiers','devis','equipe','heures','absences','materiel','comptabilite']);

-- Le patron, ou un assistant actif qui a au moins un des droits demandés.
create or replace function public.peut(eid uuid, variadic modules text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membres
                 where user_id = auth.uid() and entreprise_id = eid and actif
                   and (role = 'patron' or (role = 'assistant' and droits && modules)))
$$;
revoke execute on function public.peut(uuid, text[]) from public, anon;
grant execute on function public.peut(uuid, text[]) to authenticated;

-- Fonctions qui réservaient une action « au patron » : on les ouvre au droit concerné.
do $$
declare r record; def text;
begin
  for r in select * from (values
      ('emettre_document(uuid)', 'devis'),
      ('copier_document(uuid,text)', 'devis'),
      ('proteger_validation_heures()', 'heures'),
      ('inviter_salarie(uuid,text,text,text)', 'equipe')) as t(sig, module)
  loop
    def := pg_get_functiondef(('public.' || r.sig)::regprocedure);
    def := regexp_replace(def, 'public\.suis_patron\(([^)]*)\)', 'public.peut(\1, ''' || r.module || ''')', 'g');
    execute def;
  end loop;
end $$;

create or replace function public.chantier_du_patron(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chantiers c where c.id = cid and public.peut(c.entreprise_id, 'chantiers'))
$$;

-- ── Politiques : chaque table est ouverte au droit qui la concerne ──
-- Équipe
drop policy if exists mem_patron on public.membres;
create policy mem_patron on public.membres for all
  using (public.peut(entreprise_id, 'equipe')) with check (public.peut(entreprise_id, 'equipe'));
drop policy if exists inv_patron on public.invitations;
create policy inv_patron on public.invitations for all
  using (public.suis_patron(entreprise_id)
         or (public.peut(entreprise_id, 'equipe') and exists (select 1 from public.membres m where m.id = membre_id and m.role = 'salarie')))
  with check (public.suis_patron(entreprise_id)
         or (public.peut(entreprise_id, 'equipe') and exists (select 1 from public.membres m where m.id = membre_id and m.role = 'salarie')));
drop policy if exists eq_patron on public.equipes;
create policy eq_patron on public.equipes for all
  using (public.peut(entreprise_id, 'equipe')) with check (public.peut(entreprise_id, 'equipe'));

-- Clients, devis et factures
drop policy if exists cli_patron on public.clients;
create policy cli_patron on public.clients for all
  using (public.peut(entreprise_id, 'devis')) with check (public.peut(entreprise_id, 'devis'));
create policy cli_lecture_gestion on public.clients for select
  using (public.peut(entreprise_id, 'chantiers', 'comptabilite'));
drop policy if exists doc_patron on public.documents;
create policy doc_patron on public.documents for all
  using (public.peut(entreprise_id, 'devis')) with check (public.peut(entreprise_id, 'devis'));
create policy doc_lecture_compta on public.documents for select using (public.peut(entreprise_id, 'comptabilite'));
drop policy if exists lig_patron on public.document_lignes;
create policy lig_patron on public.document_lignes for all
  using (exists (select 1 from public.documents d where d.id = document_id and public.peut(d.entreprise_id, 'devis')))
  with check (exists (select 1 from public.documents d where d.id = document_id and public.peut(d.entreprise_id, 'devis')));
create policy lig_lecture_compta on public.document_lignes for select
  using (exists (select 1 from public.documents d where d.id = document_id and public.peut(d.entreprise_id, 'comptabilite')));
-- Informations légales : lecture pour émettre / exporter, écriture au patron seul
create policy legal_lecture_gestion on public.entreprise_legal for select using (public.peut(entreprise_id, 'devis', 'comptabilite'));

-- Chantiers
drop policy if exists ch_patron on public.chantiers;
create policy ch_patron on public.chantiers for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
create policy ch_lecture_gestion on public.chantiers for select
  using (public.peut(entreprise_id, 'devis', 'heures', 'absences', 'materiel', 'equipe', 'comptabilite'));
drop policy if exists plan_patron on public.planning;
create policy plan_patron on public.planning for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
drop policy if exists cdoc_patron on public.chantier_documents;
create policy cdoc_patron on public.chantier_documents for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
drop policy if exists photo_patron on public.chantier_photos;
create policy photo_patron on public.chantier_photos for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));
drop policy if exists av_patron on public.chantier_avancement;
create policy av_patron on public.chantier_avancement for all
  using (public.peut(entreprise_id, 'chantiers')) with check (public.peut(entreprise_id, 'chantiers'));

-- Heures, absences, matériel
drop policy if exists h_patron on public.heures_jours;
create policy h_patron on public.heures_jours for all
  using (public.peut(entreprise_id, 'heures')) with check (public.peut(entreprise_id, 'heures'));
create policy h_lecture_compta on public.heures_jours for select using (public.peut(entreprise_id, 'comptabilite'));
drop policy if exists s_patron on public.soldes_mensuels;
create policy s_patron on public.soldes_mensuels for all
  using (public.peut(entreprise_id, 'heures')) with check (public.peut(entreprise_id, 'heures'));
create policy s_lecture_compta on public.soldes_mensuels for select using (public.peut(entreprise_id, 'comptabilite'));
drop policy if exists abs_patron on public.absences;
create policy abs_patron on public.absences for all
  using (public.peut(entreprise_id, 'absences')) with check (public.peut(entreprise_id, 'absences'));
create policy abs_lecture_heures on public.absences for select using (public.peut(entreprise_id, 'heures', 'comptabilite'));
drop policy if exists mat_patron on public.materiel_signalements;
create policy mat_patron on public.materiel_signalements for all
  using (public.peut(entreprise_id, 'materiel')) with check (public.peut(entreprise_id, 'materiel'));

-- Notifications (pastilles rouges) : tout assistant qui a au moins un droit
drop policy if exists notif_patron on public.notifications;
create policy notif_patron on public.notifications for all
  using (public.peut(entreprise_id, 'chantiers', 'devis', 'equipe', 'heures', 'absences', 'materiel', 'comptabilite'))
  with check (public.peut(entreprise_id, 'chantiers', 'devis', 'equipe', 'heures', 'absences', 'materiel', 'comptabilite'));

-- ── Garde-fou : seul le patron crée ou modifie un patron / un assistant / des droits ──
create or replace function public.proteger_membres()
returns trigger language plpgsql security definer set search_path = public as $$
declare eid uuid := coalesce(new.entreprise_id, old.entreprise_id);
begin
  if auth.uid() is null or public.suis_patron(eid) then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    if new.role <> 'salarie' or cardinality(new.droits) > 0 then raise exception 'Réservé au patron'; end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role or new.droits is distinct from old.droits or new.entreprise_id is distinct from old.entreprise_id then
      raise exception 'Réservé au patron';
    end if;
    -- seule exception : la personne invitée qui rejoint son entreprise
    if old.role <> 'salarie' and not (old.user_id is null and new.user_id = auth.uid()) then raise exception 'Réservé au patron'; end if;
    return new;
  else
    if old.role <> 'salarie' then raise exception 'Réservé au patron'; end if;
    return old;
  end if;
end $$;
drop trigger if exists trg_proteger_membres on public.membres;
create trigger trg_proteger_membres before insert or update or delete on public.membres
  for each row execute function public.proteger_membres();

-- Le patron invite un assistant avec ses droits
create or replace function public.inviter_assistant(p_entreprise uuid, p_prenom text, p_nom text, p_poste text, p_droits text[])
returns text language plpgsql security definer set search_path = public as $$
declare mid uuid; c text;
begin
  if not public.suis_patron(p_entreprise) then raise exception 'Réservé au patron'; end if;
  insert into public.membres (entreprise_id, role, prenom, nom, poste, droits)
    values (p_entreprise, 'assistant', p_prenom, p_nom, nullif(p_poste, ''), coalesce(p_droits, '{}')) returning id into mid;
  insert into public.invitations (entreprise_id, membre_id) values (p_entreprise, mid) returning code into c;
  return c;
end $$;
revoke execute on function public.inviter_assistant(uuid,text,text,text,text[]) from public, anon;
grant execute on function public.inviter_assistant(uuid,text,text,text,text[]) to authenticated;
