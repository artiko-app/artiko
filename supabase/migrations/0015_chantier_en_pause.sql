-- Nouveau statut de chantier : en pause
alter table public.chantiers drop constraint if exists chantiers_statut_check;
alter table public.chantiers add constraint chantiers_statut_check
  check (statut in ('a_planifier','en_cours','en_pause','termine','annule'));
