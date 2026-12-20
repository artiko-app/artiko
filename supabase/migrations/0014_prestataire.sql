-- Nouveau type de personne dans l'équipe : auto-entrepreneur / prestataire extérieur
alter table public.membres drop constraint if exists membres_fonction_check;
alter table public.membres add constraint membres_fonction_check
  check (fonction in ('ouvrier', 'chef', 'interimaire', 'prestataire'));
