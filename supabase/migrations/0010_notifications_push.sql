-- Notifications push (téléphone) : abonnements des appareils + clés d'envoi.
-- Les e-mails automatiques n'ont besoin d'aucune table (fonction « notifier »).

create table public.push_abonnements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_abonnements_user_idx on public.push_abonnements (user_id);
alter table public.push_abonnements enable row level security;
create policy push_lecture on public.push_abonnements for select to authenticated using (user_id = auth.uid());
create policy push_suppression on public.push_abonnements for delete to authenticated using (user_id = auth.uid());

-- Un appareil appartient à la personne connectée dessus (même s'il a servi à quelqu'un d'autre avant).
create or replace function public.enregistrer_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into public.push_abonnements (user_id, endpoint, p256dh, auth)
    values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke execute on function public.enregistrer_push(text,text,text) from public, anon;
grant execute on function public.enregistrer_push(text,text,text) to authenticated;

-- Clés VAPID (créées automatiquement par la fonction « notifier » au premier usage).
-- Aucune règle d'accès : seule la clé « service » de la fonction peut lire cette table.
create table public.push_cles (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_cles enable row level security;
revoke all on public.push_cles from anon, authenticated;
