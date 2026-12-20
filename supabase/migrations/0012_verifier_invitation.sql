-- Page « Rejoindre » : on vérifie le code AVANT de montrer le formulaire de création de compte.
-- Ne révèle que le prénom et le nom de l'entreprise, à qui détient le code secret.
create or replace function public.verifier_invitation(p_code text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(
    (select json_build_object('valide', true, 'prenom', m.prenom, 'entreprise', e.nom)
       from public.invitations i
       join public.entreprises e on e.id = i.entreprise_id
       left join public.membres m on m.id = i.membre_id
      where i.code = lower(trim(p_code)) and not i.utilisee and i.expire_le > now()),
    json_build_object('valide', false));
$$;
revoke execute on function public.verifier_invitation(text) from public;
grant execute on function public.verifier_invitation(text) to anon, authenticated;
