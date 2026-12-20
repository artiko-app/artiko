-- Artiko : correctif. Les règles d'accès (RLS) des chantiers se référençaient en boucle
-- (chantiers -> chantier_membres -> chantiers) : « infinite recursion detected in policy for relation chantiers ».
-- On passe par deux petites fonctions SECURITY DEFINER qui lisent sans rouvrir les règles.

create or replace function public.suis_sur_chantier(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chantier_membres cm join public.chantiers c on c.id = cm.chantier_id
                 where cm.chantier_id = cid and cm.membre_id = public.mon_membre(c.entreprise_id))
$$;

create or replace function public.chantier_du_patron(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chantiers c where c.id = cid and public.suis_patron(c.entreprise_id))
$$;

revoke execute on function public.suis_sur_chantier(uuid), public.chantier_du_patron(uuid) from public, anon;
grant execute on function public.suis_sur_chantier(uuid), public.chantier_du_patron(uuid) to authenticated;

drop policy if exists ch_salarie on public.chantiers;
create policy ch_salarie on public.chantiers for select using (public.suis_sur_chantier(id));

drop policy if exists chm_patron on public.chantier_membres;
create policy chm_patron on public.chantier_membres for all
  using (public.chantier_du_patron(chantier_id)) with check (public.chantier_du_patron(chantier_id));

drop policy if exists cdoc_salarie on public.chantier_documents;
create policy cdoc_salarie on public.chantier_documents for select using (public.suis_sur_chantier(chantier_id));
