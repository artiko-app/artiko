-- Espace « Admin Artiko » : réservé au compte artiko.app@gmail.com (contrôlé ICI, dans la base, pas seulement dans l'interface).
-- L'admin voit des chiffres et des coordonnées de contact, jamais le contenu des entreprises (clients, devis, heures…).

create or replace function public.suis_admin_artiko()
returns boolean language sql stable security definer set search_path = public, auth as $$
  select coalesce((select lower(u.email) = 'artiko.app@gmail.com' and u.email_confirmed_at is not null
                   from auth.users u where u.id = auth.uid()), false)
$$;
revoke execute on function public.suis_admin_artiko() from public, anon;
grant execute on function public.suis_admin_artiko() to authenticated;

create table public.admin_journal (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid references public.entreprises(id) on delete set null,
  entreprise_nom text,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);
alter table public.admin_journal enable row level security;   -- aucune policy : lecture/écriture uniquement via les fonctions ci-dessous

create or replace function public.admin_entreprises()
returns table (id uuid, nom text, ville text, email text, created_at timestamptz,
  plan_code text, plan_nom text, periodicite text, statut text, essai_fin timestamptz,
  patron_nom text, patron_email text, nb_salaries int, nb_assistants int, nb_chantiers int, nb_documents int,
  derniere_connexion timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.suis_admin_artiko() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return query
  select e.id, e.nom, e.ville, e.email, e.created_at,
    a.plan_code, p.nom, a.periodicite, a.statut, a.essai_fin,
    (select btrim(m.prenom || ' ' || m.nom) from public.membres m where m.entreprise_id = e.id and m.role = 'patron' order by m.created_at limit 1),
    (select coalesce(m.email, u.email) from public.membres m left join auth.users u on u.id = m.user_id where m.entreprise_id = e.id and m.role = 'patron' order by m.created_at limit 1),
    (select count(*)::int from public.membres m where m.entreprise_id = e.id and m.role = 'salarie' and m.actif),
    (select count(*)::int from public.membres m where m.entreprise_id = e.id and m.role = 'assistant' and m.actif),
    (select count(*)::int from public.chantiers c where c.entreprise_id = e.id),
    (select count(*)::int from public.documents d where d.entreprise_id = e.id),
    (select max(u.last_sign_in_at) from public.membres m join auth.users u on u.id = m.user_id where m.entreprise_id = e.id)
  from public.entreprises e
  left join public.abonnements a on a.entreprise_id = e.id
  left join public.plans p on p.code = a.plan_code
  order by e.created_at desc;
end $$;
revoke execute on function public.admin_entreprises() from public, anon;
grant execute on function public.admin_entreprises() to authenticated;

create or replace function public.admin_modifier_abonnement(p_entreprise uuid, p_action text, p_jours int default 14)
returns void language plpgsql security definer set search_path = public, auth as $$
declare nom_e text; texte text;
begin
  if not public.suis_admin_artiko() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  select e.nom into nom_e from public.entreprises e where e.id = p_entreprise;
  if nom_e is null then raise exception 'Entreprise introuvable'; end if;
  if p_action = 'prolonger' then
    if p_jours is null or p_jours < 1 or p_jours > 365 then raise exception 'Durée invalide (1 à 365 jours)'; end if;
    update public.abonnements set statut = case when statut = 'actif' then statut else 'essai' end,
      essai_fin = greatest(essai_fin, now()) + make_interval(days => p_jours), updated_at = now()
      where entreprise_id = p_entreprise;
    texte := 'Essai prolongé de ' || p_jours || ' jours';
  elsif p_action = 'suspendre' then
    update public.abonnements set statut = 'annule', updated_at = now() where entreprise_id = p_entreprise;
    texte := 'Compte suspendu (lecture seule)';
  elsif p_action = 'activer' then
    update public.abonnements set statut = 'actif', updated_at = now() where entreprise_id = p_entreprise;
    texte := 'Compte activé (abonnement offert ou réglé hors Stripe)';
  else raise exception 'Action inconnue';
  end if;
  insert into public.admin_journal(entreprise_id, entreprise_nom, action, detail) values (p_entreprise, nom_e, p_action, texte);
end $$;
revoke execute on function public.admin_modifier_abonnement(uuid, text, int) from public, anon;
grant execute on function public.admin_modifier_abonnement(uuid, text, int) to authenticated;

create or replace function public.admin_journal_liste()
returns table (created_at timestamptz, entreprise_nom text, detail text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.suis_admin_artiko() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return query select j.created_at, j.entreprise_nom, j.detail from public.admin_journal j order by j.created_at desc limit 30;
end $$;
revoke execute on function public.admin_journal_liste() from public, anon;
grant execute on function public.admin_journal_liste() to authenticated;
