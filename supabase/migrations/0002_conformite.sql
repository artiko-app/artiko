-- Artiko : conformité facturation (devis / factures / avoirs) et mentions légales.
-- À exécuter APRÈS 0001_socle.sql.
-- Objectifs : numérotation chronologique continue sans trou, documents figés après émission
-- (correction par avoir), chaîne d'empreintes d'intégrité, mentions légales de l'entreprise.

-- ───────────────────────── Mentions légales de l'entreprise (patron uniquement) ─────────────────────────
create table if not exists public.entreprise_legal (
  entreprise_id uuid primary key references public.entreprises(id) on delete cascade,
  forme_juridique text,
  capital_cents bigint,
  rcs text,
  regime_tva text not null default 'reel' check (regime_tva in ('reel','franchise')),
  assureur_decennale text,
  police_decennale text,
  zone_decennale text not null default 'France métropolitaine',
  iban text,
  bic text,
  conditions_paiement text not null default 'Paiement à 30 jours à compter de la date de la facture.',
  mentions_recouvrement text not null default 'En cas de retard de paiement : pénalités égales à 3 fois le taux d''intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement. Pas d''escompte pour paiement anticipé.',
  updated_at timestamptz not null default now()
);
alter table public.entreprise_legal enable row level security;
create policy legal_patron on public.entreprise_legal for all
  using (public.suis_patron(entreprise_id)) with check (public.suis_patron(entreprise_id));

-- ───────────────────────── Documents : champs bâtiment et intégrité ─────────────────────────
alter table public.documents alter column numero drop not null;   -- le numéro est attribué à l'émission
alter table public.documents
  add column if not exists nature text not null default 'standard' check (nature in ('standard','acompte','situation','solde')),
  add column if not exists date_prestation date,
  add column if not exists retenue_garantie_pct numeric(4,2) not null default 0 check (retenue_garantie_pct between 0 and 5),
  add column if not exists autoliquidation boolean not null default false,
  add column if not exists mention_tva_reduite text,
  add column if not exists validite_jours int not null default 30,
  add column if not exists delai_execution text,
  add column if not exists devis_payant boolean not null default false,
  add column if not exists document_origine_id uuid references public.documents(id),
  add column if not exists annee int,
  add column if not exists emis_le timestamptz,
  add column if not exists hash text,
  add column if not exists hash_precedent text;

create table if not exists public.compteurs_documents (
  entreprise_id uuid references public.entreprises(id) on delete cascade,
  type text,
  annee int,
  dernier int not null default 0,
  primary key (entreprise_id, type, annee)
);
alter table public.compteurs_documents enable row level security;  -- aucune policy : accès par les fonctions seulement

-- ───────────────────────── Totaux (cents) ─────────────────────────
create or replace function public.document_totaux(p_doc uuid)
returns table(ht bigint, tva bigint, ttc bigint) language sql stable security definer set search_path = public as $$
  with l as (select round(quantite * prix_unitaire_cents)::bigint as t, tva_taux
             from public.document_lignes where document_id = p_doc)
  select coalesce(sum(t), 0)::bigint,
         coalesce(sum(round(t * tva_taux / 100)), 0)::bigint,
         (coalesce(sum(t), 0) + coalesce(sum(round(t * tva_taux / 100)), 0))::bigint
  from l
$$;

-- ───────────────────────── Émission : numéro continu + empreinte ─────────────────────────
create or replace function public.emettre_document(p_id uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  d public.documents; n int; num text; pref text; an int; prev text; payload text; h text;
  t record; nlig int;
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

  update public.documents set numero = num, annee = an, date_emission = current_date, emis_le = now(),
         statut = 'envoye', hash = h, hash_precedent = prev where id = p_id;
  return num;
end $$;

-- ───────────────────────── Figer les documents émis ─────────────────────────
create or replace function public.proteger_documents_emis()
returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.emis_le is not null then
      raise exception 'Un document émis ne peut pas être supprimé : créez un avoir.';
    end if;
    return old;
  end if;
  if old.emis_le is not null then
    if (to_jsonb(new) - 'statut') is distinct from (to_jsonb(old) - 'statut') then
      raise exception 'Un document émis ne peut plus être modifié : créez un avoir.';
    end if;
    if new.statut = 'brouillon' then raise exception 'Un document émis ne peut pas redevenir brouillon.'; end if;
  end if;
  return new;
end $$;
create trigger trg_documents_figes before update or delete on public.documents
  for each row execute function public.proteger_documents_emis();

create or replace function public.proteger_lignes_emises()
returns trigger language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  if tg_op = 'DELETE' then did := old.document_id; else did := new.document_id; end if;
  if exists (select 1 from public.documents where id = did and emis_le is not null) then
    raise exception 'Les lignes d''un document émis sont figées.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger trg_lignes_figees before insert or update or delete on public.document_lignes
  for each row execute function public.proteger_lignes_emises();

-- ───────────────────────── Avoir et transformation devis → facture ─────────────────────────
create or replace function public.copier_document(p_source uuid, p_type text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.documents; nv uuid;
begin
  select * into s from public.documents where id = p_source;
  if not found then raise exception 'Document introuvable'; end if;
  if not public.suis_patron(s.entreprise_id) then raise exception 'Réservé au patron'; end if;
  insert into public.documents (entreprise_id, type, client_id, chantier_id, objet, mentions, nature, autoliquidation,
      retenue_garantie_pct, mention_tva_reduite, document_origine_id, statut)
    values (s.entreprise_id, p_type, s.client_id, s.chantier_id, s.objet, s.mentions, 'standard', s.autoliquidation,
      s.retenue_garantie_pct, s.mention_tva_reduite, s.id, 'brouillon')
    returning id into nv;
  insert into public.document_lignes (document_id, ordre, designation, quantite, unite, prix_unitaire_cents, tva_taux)
    select nv, ordre, designation, quantite, unite, prix_unitaire_cents, tva_taux
    from public.document_lignes where document_id = p_source;
  return nv;
end $$;

create or replace function public.creer_avoir(p_facture uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare f public.documents;
begin
  select * into f from public.documents where id = p_facture;
  if not found or f.type <> 'facture' or f.emis_le is null then
    raise exception 'Un avoir se crée à partir d''une facture émise';
  end if;
  return public.copier_document(p_facture, 'avoir');
end $$;

create or replace function public.devis_vers_facture(p_devis uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare dv public.documents;
begin
  select * into dv from public.documents where id = p_devis;
  if not found or dv.type <> 'devis' or dv.emis_le is null then
    raise exception 'La facture se crée à partir d''un devis émis';
  end if;
  return public.copier_document(p_devis, 'facture');
end $$;

revoke execute on function public.emettre_document(uuid), public.creer_avoir(uuid), public.devis_vers_facture(uuid),
  public.copier_document(uuid, text), public.document_totaux(uuid) from public, anon;
grant execute on function public.emettre_document(uuid), public.creer_avoir(uuid), public.devis_vers_facture(uuid),
  public.document_totaux(uuid) to authenticated;
