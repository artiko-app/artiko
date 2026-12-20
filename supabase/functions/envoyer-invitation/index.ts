// Envoie le mail d'invitation d'un salarié (message automatique, sans réponse possible).
// Secrets Supabase à créer : RESEND_API_KEY (clé Resend) ; facultatif : MAIL_EXPEDITEUR, SITE_URL.
// Ce fichier est généré à partir de supabase/email-templates/invitation.html (gabarit).
import { createClient } from 'npm:@supabase/supabase-js@2'

const GABARIT = "<!doctype html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"color-scheme\" content=\"dark\">\n<title>Ton accès Artiko</title>\n</head>\n<body style=\"margin:0;padding:0;background:#0d0e11;\">\n<!-- Variables : {{prenom}} {{entreprise}} {{code}} {{lien}} {{lien_guide}} (aucun nom de personne) -->\n<div style=\"display:none;max-height:0;overflow:hidden;opacity:0;\">{{entreprise}} t'a créé un accès Artiko. Ton code : {{code}}</div>\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#0d0e11;\">\n<tr><td align=\"center\" style=\"padding:28px 12px;\">\n\n<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;max-width:600px;font-family:Arial,Helvetica,sans-serif;\">\n\n<!-- Logo -->\n<tr><td style=\"padding:0 4px 18px 4px;\">\n  <table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td style=\"background:#3b82f6;border-radius:9px;width:34px;height:34px;text-align:center;font-size:20px;font-weight:800;color:#ffffff;line-height:34px;\">A</td>\n    <td style=\"padding-left:10px;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:.3px;\">Artiko</td>\n  </tr></table>\n</td></tr>\n\n<!-- Carte principale -->\n<tr><td style=\"background:#17181c;border:1px solid #262a33;border-radius:16px;overflow:hidden;\">\n\n  <!-- Bandeau bleu -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td style=\"background:#12203d;padding:34px 32px 30px 32px;border-bottom:3px solid #3b82f6;\">\n      <div style=\"font-size:13px;color:#93c5fd;font-weight:700;padding-bottom:10px;\">{{entreprise}}</div>\n      <div style=\"font-size:32px;line-height:1.15;font-weight:800;color:#ffffff;\">Bonjour {{prenom}},<br>ton accès est prêt.</div>\n      <div style=\"font-size:16px;line-height:1.55;color:#c7ccd4;padding-top:12px;\">Ton entreprise t'a ajouté sur Artiko : tes chantiers, les plans, ton planning et l'avancement, au même endroit sur ton téléphone.</div>\n    </td>\n  </tr></table>\n\n  <!-- Code -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td style=\"padding:28px 32px 6px 32px;\">\n      <div style=\"font-size:14px;color:#9aa3b2;padding-bottom:8px;\">Ton code d'invitation (au cas où)</div>\n      <div style=\"background:#0d0e11;border:1px dashed #3b82f6;border-radius:12px;padding:16px;text-align:center;font-family:'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:4px;color:#ffffff;\">{{code}}</div>\n      <div style=\"font-size:13px;color:#9aa3b2;padding-top:8px;\">Valable 7 jours.</div>\n    </td>\n  </tr></table>\n\n  <!-- Bouton -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td align=\"center\" style=\"padding:20px 32px 8px 32px;\">\n      <a href=\"{{lien}}\" style=\"display:block;background:#3b82f6;color:#ffffff;text-decoration:none;font-size:17px;font-weight:700;padding:16px 20px;border-radius:12px;\">Créer mon compte</a>\n    </td>\n  </tr></table>\n\n  <!-- Étapes -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td style=\"padding:22px 32px 8px 32px;\">\n      <div style=\"font-size:18px;font-weight:800;color:#ffffff;padding-bottom:14px;\">En 3 minutes</div>\n\n      <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"padding-bottom:12px;\"><tr>\n        <td width=\"34\" valign=\"top\"><div style=\"width:26px;height:26px;border-radius:13px;background:#12203d;border:1px solid #3b82f6;color:#93c5fd;text-align:center;line-height:26px;font-size:13px;font-weight:700;\">1</div></td>\n        <td style=\"font-size:15px;line-height:1.5;color:#c7ccd4;padding-bottom:12px;\"><b style=\"color:#fff;\">Appuie sur « Créer mon compte »</b> depuis ton téléphone.</td>\n      </tr>\n      <tr>\n        <td width=\"34\" valign=\"top\"><div style=\"width:26px;height:26px;border-radius:13px;background:#12203d;border:1px solid #3b82f6;color:#93c5fd;text-align:center;line-height:26px;font-size:13px;font-weight:700;\">2</div></td>\n        <td style=\"font-size:15px;line-height:1.5;color:#c7ccd4;padding-bottom:12px;\"><b style=\"color:#fff;\">Connecte-toi avec Google</b> ou crée ton compte avec ton e-mail. Ton espace s'ouvre tout seul.</td>\n      </tr>\n      <tr>\n        <td width=\"34\" valign=\"top\"><div style=\"width:26px;height:26px;border-radius:13px;background:#12203d;border:1px solid #3b82f6;color:#93c5fd;text-align:center;line-height:26px;font-size:13px;font-weight:700;\">3</div></td>\n        <td style=\"font-size:15px;line-height:1.5;color:#c7ccd4;padding-bottom:4px;\"><b style=\"color:#fff;\">Installe l'appli</b> sur ton écran d'accueil.</td>\n      </tr></table>\n    </td>\n  </tr></table>\n\n  <!-- Guide en images -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td align=\"center\" style=\"padding:0 32px 6px 32px;\">\n      <a href=\"{{lien_guide}}\" style=\"display:block;background:#12203d;border:1px solid #3b82f6;color:#93c5fd;text-decoration:none;font-size:15px;font-weight:700;padding:13px 18px;border-radius:12px;\">Voir comment installer l'appli, en images</a>\n    </td>\n  </tr></table>\n\n  <!-- Installer -->\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n    <td style=\"padding:10px 32px 30px 32px;\">\n      <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>\n        <td width=\"49%\" valign=\"top\" style=\"background:#0d0e11;border:1px solid #262a33;border-radius:12px;padding:14px;font-size:14px;line-height:1.5;color:#c7ccd4;\"><b style=\"color:#fff;\">iPhone (Safari)</b><br>Bouton Partager, puis « Sur l'écran d'accueil ».</td>\n        <td width=\"2%\"></td>\n        <td width=\"49%\" valign=\"top\" style=\"background:#0d0e11;border:1px solid #262a33;border-radius:12px;padding:14px;font-size:14px;line-height:1.5;color:#c7ccd4;\"><b style=\"color:#fff;\">Android (Chrome)</b><br>Menu ⋮, puis « Installer l'application ».</td>\n      </tr></table>\n    </td>\n  </tr></table>\n\n</td></tr>\n\n<!-- Pied -->\n<tr><td style=\"padding:18px 8px 0 8px;font-size:12px;line-height:1.6;color:#7c8594;text-align:center;\">\n  Message automatique, merci de ne pas répondre.<br>\n  Tu ne connais pas {{entreprise}} ? Ignore ce mail, rien ne se passera.<br>\n  artikoapp.fr\n</td></tr>\n\n</table>\n</td></tr>\n</table>\n</body>\n</html>\n"

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const rep = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const echapper = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { code } = await req.json()
    if (typeof code !== 'string' || !code) return rep({ erreur: 'Code manquant.' }, 400)
    // On agit avec les droits du patron connecté : la base refuse tout ce qui n'est pas à lui.
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: inv } = await db.from('invitations').select('code, email, membre_id, utilisee').eq('code', code).maybeSingle()
    if (!inv) return rep({ erreur: 'Invitation introuvable.' }, 404)
    if (inv.utilisee) return rep({ erreur: 'Invitation déjà utilisée.' }, 409)
    if (!inv.email) return rep({ erreur: 'Pas d’e-mail pour cette invitation.' }, 400)
    const { data: mem } = await db.from('membres').select('prenom, entreprise_id').eq('id', inv.membre_id).maybeSingle()
    if (!mem) return rep({ erreur: 'Salarié introuvable.' }, 404)
    const { data: ent } = await db.from('entreprises').select('nom').eq('id', mem.entreprise_id).maybeSingle()

    const lien = `${Deno.env.get('SITE_URL') ?? 'https://artikoapp.fr'}/rejoindre?code=${encodeURIComponent(inv.code)}`
    const html = GABARIT
      .replaceAll('{{prenom}}', echapper(mem.prenom ?? ''))
      .replaceAll('{{entreprise}}', echapper(ent?.nom ?? 'Ton entreprise'))
      .replaceAll('{{code}}', echapper(inv.code))
      .replaceAll('{{lien}}', lien)
      .replaceAll('{{lien_guide}}', `${Deno.env.get('SITE_URL') ?? 'https://artikoapp.fr'}/installer`)
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('MAIL_EXPEDITEUR') ?? 'Artiko <noreply@artikoapp.fr>',
        to: [inv.email],
        subject: 'Ton accès Artiko : crée ton compte et installe l’appli',
        html,
      }),
    })
    if (!r.ok) return rep({ erreur: 'Envoi impossible pour le moment.' }, 502)
    return rep({ ok: true })
  } catch {
    return rep({ erreur: 'Erreur.' }, 500)
  }
})
