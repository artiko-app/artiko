-- Signature en ligne du devis par le client (lien privé, sans compte)
alter table public.documents
  add column if not exists signature_token uuid unique,
  add column if not exists signe_nom text,
  add column if not exists signe_le timestamptz,
  add column if not exists signe_hash text;

-- Un document émis reste figé ; seuls le statut et la signature (posée par les fonctions ci-dessous) peuvent changer.
create or replace function public.proteger_documents_emis()
returns trigger language plpgsql as $$
declare cles text[] := array['signature_token','signe_nom','signe_le','signe_hash'];
begin
  if tg_op = 'DELETE' then
    if old.emis_le is not null then
      raise exception 'Un document émis ne peut pas être supprimé : créez un avoir.';
    end if;
    return old;
  end if;
  if old.emis_le is not null then
    if (to_jsonb(new) - 'statut' - cles) is distinct from (to_jsonb(old) - 'statut' - cles) then
      raise exception 'Un document émis ne peut plus être modifié : créez un avoir.';
    end if;
    if (to_jsonb(new) - 'statut') is distinct from (to_jsonb(old) - 'statut')
       and coalesce(current_setting('app.signature', true), '') <> 'on' then
      raise exception 'La signature ne peut être posée que par le client, depuis son lien.';
    end if;
    if new.statut = 'brouillon' then raise exception 'Un document émis ne peut pas redevenir brouillon.'; end if;
  end if;
  return new;
end $$;

-- Le patron génère (ou retrouve) le lien de signature d'un devis émis
create or replace function public.lien_signature(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare d public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  if not found or not public.peut(d.entreprise_id, 'devis') then raise exception 'Accès refusé'; end if;
  if d.type <> 'devis' or d.emis_le is null then raise exception 'Le devis doit d''abord être émis.'; end if;
  if d.signature_token is null then
    perform set_config('app.signature', 'on', true);
    update public.documents set signature_token = gen_random_uuid() where id = p_id returning * into d;
  end if;
  return d.signature_token;
end $$;

-- Ce que voit le client sur la page de signature
create or replace function public.devis_a_signer(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d public.documents; e public.entreprises; l public.entreprise_legal; t record; c text;
begin
  select * into d from public.documents where signature_token = p_token and type = 'devis' and emis_le is not null;
  if not found then return null; end if;
  select * into e from public.entreprises where id = d.entreprise_id;
  select * into l from public.entreprise_legal where entreprise_id = d.entreprise_id;
  select nom into c from public.clients where id = d.client_id;
  select * into t from public.document_totaux(d.id);
  return jsonb_build_object(
    'numero', d.numero, 'objet', d.objet, 'date_emission', d.date_emission, 'validite_jours', d.validite_jours,
    'delai_execution', d.delai_execution, 'statut', d.statut, 'signe_nom', d.signe_nom, 'signe_le', d.signe_le,
    'retenue_garantie_pct', d.retenue_garantie_pct, 'autoliquidation', d.autoliquidation, 'mention_tva_reduite', d.mention_tva_reduite,
    'expire', (d.date_emission + d.validite_jours) < current_date,
    'entreprise', jsonb_build_object('nom', e.nom, 'siret', e.siret, 'adresse', e.adresse, 'code_postal', e.code_postal,
      'ville', e.ville, 'telephone', e.telephone, 'email', e.email, 'assureur', l.assureur_decennale),
    'client', c, 'ht', t.ht, 'tva', t.tva, 'ttc', t.ttc,
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('designation', designation, 'quantite', quantite, 'unite', unite,
        'prix_unitaire_cents', prix_unitaire_cents, 'tva_taux', tva_taux) order by ordre, id)
      from public.document_lignes where document_id = d.id), '[]'::jsonb));
end $$;

-- Le client signe : nom saisi + « bon pour accord », horodaté et rattaché à l'empreinte du devis
create or replace function public.signer_devis(p_token uuid, p_nom text, p_accord boolean)
returns void language plpgsql security definer set search_path = public as $$
declare d public.documents;
begin
  if not coalesce(p_accord, false) then raise exception 'Coche « Bon pour accord » pour signer.'; end if;
  if length(trim(coalesce(p_nom, ''))) < 3 or length(p_nom) > 120 then raise exception 'Écris ton nom et ton prénom.'; end if;
  select * into d from public.documents where signature_token = p_token and type = 'devis' and emis_le is not null for update;
  if not found then raise exception 'Lien invalide.'; end if;
  if d.signe_le is not null then raise exception 'Ce devis est déjà signé.'; end if;
  if d.statut in ('refuse', 'annule') then raise exception 'Ce devis n''est plus disponible.'; end if;
  if (d.date_emission + d.validite_jours) < current_date then raise exception 'Ce devis n''est plus valable : demande-en un nouveau.'; end if;
  perform set_config('app.signature', 'on', true);
  update public.documents set signe_nom = trim(p_nom), signe_le = now(), signe_hash = d.hash, statut = 'accepte' where id = d.id;
  insert into public.notifications (entreprise_id, titre, corps)
  values (d.entreprise_id, 'Devis signé : ' || coalesce(d.numero, ''), trim(p_nom) || ' a signé le devis' || coalesce(' « ' || d.objet || ' »', '') || '.');
end $$;

revoke execute on function public.lien_signature(uuid), public.devis_a_signer(uuid), public.signer_devis(uuid, text, boolean) from public;
grant execute on function public.lien_signature(uuid) to authenticated;
grant execute on function public.devis_a_signer(uuid), public.signer_devis(uuid, text, boolean) to anon, authenticated;
