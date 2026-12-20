-- Artiko : coordonnées du salarié invité (pour lui envoyer le message d'invitation par SMS, WhatsApp ou e-mail).
-- Elles sont rangées dans l'invitation (visible du patron seul), pas dans la fiche équipe (visible de tous les salariés).
alter table public.invitations add column if not exists telephone text, add column if not exists email text;
