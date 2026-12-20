-- Artiko : données nécessaires à la facture électronique (Factur-X / CII, norme EN 16931) et à la réforme française.
-- À exécuter APRÈS 0003_lecture_seule.sql.
-- Ajoute : SIREN / n° TVA / pays du client, option TVA sur les débits, catégorie d'opération (LB/PS/LBPS),
-- et une COPIE FIGÉE des données vendeur / client / livraison prise à l'émission
-- (si le client change d'adresse plus tard, la facture déjà émise ne change pas).

alter table public.clients
  add column if not exists siren text,
  add column if not exists tva_numero text,
  add column if not exists pays text not null default 'FR';

alter table public.entreprise_legal
  add column if not exists option_debits boolean not null default false,
  add column if not exists delai_paiement_jours int not null default 30 check (delai_paiement_jours between 0 and 60);

alter table public.documents
  add column if not exists categorie_operation text not null default 'PS' check (categorie_operation in ('LB','PS','LBPS')),
  add column if not exists donnees_facture jsonb;

-- ───────────────────────── Totaux : TVA calculée par taux sur la somme des bases (règle EN 16931) ─────────────────────────
create or replace function public.document_totaux(p_doc uuid)
returns table(ht bigint, tva bigint, ttc bigint) language sql stable security definer set search_path = public as $$
  with l as (select round(quantite * prix_unitaire_cents)::bigint as t, tva_taux
             from public.document_lignes where document_id = p_doc),
       g as (select sum(t)::bigint as base, tva_taux from l group by tva_taux)
  select coalesce(sum(base), 0)::bigint,
         coalesce(sum(round(base * tva_taux / 100)), 0)::bigint,
         (coalesce(sum(base), 0) + coalesce(sum(round(base * tva_taux / 100)), 0))::bigint
  from g
$$;

-- ───────────────────────── Copie d'un document : garde la catégorie d'opération ─────────────────────────
create or replace function public.copier_document(p_source uuid, p_type text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.documents; nv uuid;
begin
  select * into s from public.documents where id = p_source;
  if not found then raise exception 'Document introuvable'; end if;
  if not public.suis_patron(s.entreprise_id) then raise exception 'Réservé au patron'; end if;
  insert into public.documents (entreprise_id, type, client_id, chantier_id, objet, mentions, nature, autoliquidation,
      retenue_garantie_pct, mention_tva_reduite, document_origine_id, statut, categorie_operation, date_prestation)
    values (s.entreprise_id, p_type, s.client_id, s.chantier_id, s.objet, s.mentions, 'standard', s.autoliquidation,
      s.retenue_garantie_pct, s.mention_tva_reduite, s.id, 'brouillon', s.categorie_operation, s.date_prestation)
    returning id into nv;
  insert into public.document_lignes (document_id, ordre, designation, quantite, unite, prix_unitaire_cents, tva_taux)
    select nv, ordre, designation, quantite, unite, prix_unitaire_cents, tva_taux
    from public.document_lignes where document_id = p_source;
  return nv;
end $$;

-- ───────────────────────── Émission : numéro continu + empreinte + copie figée des données ─────────────────────────
create or replace function public.emettre_document(p_id uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  d public.documents; n int; num text; pref text; an int; prev text; payload text; h text;
  t record; nlig int;
  e public.entreprises; lg public.entreprise_legal; c public.clients; ch public.chantiers;
  siren_v text; siren_c text; livraison jsonb; echeance date;
begin
  select * into d from public.documents where id = p_id for update;
  if not found then raise exception 'Document introuvable'; end if;
  if not public.suis_patron(d.entreprise_id) then raise exception 'Réservé au patron'; end if;
  if d.emis_le is not null then raise exception 'Document déjà émis'; end if;
  if d.client_id is null then raise exception 'Choisissez un client avant d''émettre'; end if;
  select count(*) into nlig from public.document_lignes where document_id = p_id;
  if nlig = 0 then raise exception 'Ajoutez au moins une ligne avant d''émettre'; end if;

  perform pg_advisory_xact_lock(hashtext(d.entreprise_id::text));   -- chaîne et compteurs sérialisés par entreprise
  if d.autoliquidation then update public.document_lignes set tva_taux = 0 where document_id = p_id; end if;

  an := extract(year from current_date)::int;
  pref := case d.type when 'devis' then 'DEV' when 'facture' then 'FAC' else 'AV' end;
  insert into public.compteurs_documents (entreprise_id, type, annee, dernier) values (d.entreprise_id, d.type, an, 1)
    on conflict (entreprise_id, type, annee) do update set dernier = public.compteurs_documents.dernier + 1
    returning dernier into n;
  num := pref || '-' || an || '-' || lpad(n::text, 4, '0');

  select hash into prev from public.documents
    where entreprise_id = d.entreprise_id and emis_le is not null order by emis_le desc, numero desc limit 1;
  select * into t from public.document_totaux(p_id);
  payload := num || '|' || d.type || '|' || current_date || '|' || d.client_id || '|' || t.ht || '|' || t.tva || '|' || t.ttc || '|' ||
    coalesce((select string_agg(designation || ':' || quantite || ':' || prix_unitaire_cents || ':' || tva_taux, ';' order by ordre, id)
              from public.document_lignes where document_id = p_id), '');
  h := encode(digest(coalesce(prev, '') || payload, 'sha256'), 'hex');

  -- copie figée : vendeur, client, adresse de livraison (chantier si différente de l'adresse de facturation)
  select * into e from public.entreprises where id = d.entreprise_id;
  select * into lg from public.entreprise_legal where entreprise_id = d.entreprise_id;
  select * into c from public.clients where id = d.client_id;
  if d.chantier_id is not null then select * into ch from public.chantiers where id = d.chantier_id; end if;
  siren_v := left(regexp_replace(coalesce(e.siret, ''), '\D', '', 'g'), 9);
  siren_c := coalesce(nullif(regexp_replace(coalesce(c.siren, ''), '\D', '', 'g'), ''), left(regexp_replace(coalesce(c.siret, ''), '\D', '', 'g'), 9));
  if length(siren_v) <> 9 then siren_v := null; end if;
  if length(coalesce(siren_c, '')) <> 9 then siren_c := null; end if;
  livraison := null;
  if ch.id is not null and coalesce(ch.adresse, '') <> '' and
     (coalesce(ch.adresse, '') is distinct from coalesce(c.adresse, '') or coalesce(ch.code_postal, '') is distinct from coalesce(c.code_postal, '')
      or coalesce(ch.ville, '') is distinct from coalesce(c.ville, '')) then
    livraison := jsonb_build_object('adresse', ch.adresse, 'code_postal', ch.code_postal, 'ville', ch.ville, 'pays', 'FR');
  end if;
  echeance := coalesce(d.date_echeance, current_date + coalesce(lg.delai_paiement_jours, 30));

  update public.documents set numero = num, annee = an, date_emission = current_date, emis_le = now(),
         statut = 'envoye', hash = h, hash_precedent = prev, date_echeance = echeance,
         donnees_facture = jsonb_build_object(
           'vendeur', jsonb_build_object('nom', e.nom, 'siret', e.siret, 'siren', siren_v, 'tva', e.tva_numero,
              'adresse', e.adresse, 'code_postal', e.code_postal, 'ville', e.ville, 'pays', 'FR', 'email', e.email,
              'telephone', e.telephone, 'forme_juridique', lg.forme_juridique, 'capital_cents', lg.capital_cents, 'rcs', lg.rcs,
              'regime_tva', coalesce(lg.regime_tva, 'reel'), 'option_debits', coalesce(lg.option_debits, false),
              'iban', lg.iban, 'bic', lg.bic, 'conditions_paiement', lg.conditions_paiement,
              'mentions_recouvrement', lg.mentions_recouvrement),
           'client', jsonb_build_object('nom', c.nom, 'type', c.type, 'siren', siren_c, 'siret', c.siret, 'tva', c.tva_numero,
              'adresse', c.adresse, 'code_postal', c.code_postal, 'ville', c.ville, 'pays', coalesce(c.pays, 'FR'), 'email', c.email),
           'livraison', livraison)
   where id = p_id;
  return num;
end $$;

revoke execute on function public.emettre_document(uuid), public.copier_document(uuid, text) from public, anon;
grant execute on function public.emettre_document(uuid) to authenticated;
