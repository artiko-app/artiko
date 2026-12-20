// Notifications automatiques d'Artiko : e-mail (sans réponse possible) + push sur le téléphone.
//   { evenement: 'cle' }                                  -> clé publique pour activer les notifications
//   { evenement: 'test' }                                 -> notification de test à soi-même
//   { evenement: 'affectation', chantier_id, membre_id }  -> le patron affecte un salarié à un chantier
//   { evenement: 'avancement', chantier_id }              -> un salarié met à jour l'avancement : le patron est prévenu
//   { evenement: 'absence_demande', absence_id }          -> un salarié demande un congé / signale une absence : le patron est prévenu
//   { evenement: 'absence_decision', absence_id }         -> le patron accepte ou refuse : le salarié est prévenu
// Secrets Supabase : RESEND_API_KEY (déjà créé pour les invitations).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const rep = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const echapper = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const SITE = Deno.env.get('SITE_URL') ?? 'https://artikoapp.fr'

function mail(titre: string, texte: string, bouton: string, lien: string) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head>
<body style="margin:0;padding:0;background:#0d0e11;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d0e11;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:Arial,Helvetica,sans-serif;">
<tr><td style="padding:0 4px 18px 4px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="background:#3b82f6;border-radius:9px;width:34px;height:34px;text-align:center;font-size:20px;font-weight:800;color:#ffffff;line-height:34px;">A</td>
<td style="padding-left:10px;font-size:22px;font-weight:800;color:#ffffff;">Artiko</td></tr></table></td></tr>
<tr><td style="background:#17181c;border:1px solid #262a33;border-radius:16px;overflow:hidden;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#12203d;padding:30px 32px;border-bottom:3px solid #3b82f6;">
<div style="font-size:26px;line-height:1.2;font-weight:800;color:#ffffff;">${echapper(titre)}</div>
<div style="font-size:16px;line-height:1.55;color:#c7ccd4;padding-top:12px;">${echapper(texte)}</div></td></tr>
<tr><td style="padding:24px 32px 30px 32px;"><a href="${lien}" style="display:block;text-align:center;background:#3b82f6;color:#ffffff;text-decoration:none;font-size:17px;font-weight:700;padding:16px 20px;border-radius:12px;">${echapper(bouton)}</a></td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0 8px;font-size:12px;line-height:1.6;color:#7c8594;text-align:center;">Message automatique, merci de ne pas répondre.<br>artikoapp.fr</td></tr>
</table></td></tr></table></body></html>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { evenement, chantier_id, membre_id, absence_id } = await req.json()
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: u } = await db.auth.getUser()
    const moi = u?.user
    if (!moi) return rep({ erreur: 'Non connecté.' }, 401)
    // La clé de service sert à lire les clés d'envoi, les abonnements et les adresses des destinataires.
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Clés VAPID : créées une seule fois, gardées en base (table sans accès public).
    let { data: cles } = await admin.from('push_cles').select('public_key, private_key').eq('id', 1).maybeSingle()
    if (!cles) {
      const k = webpush.generateVAPIDKeys()
      await admin.from('push_cles').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true })
      cles = (await admin.from('push_cles').select('public_key, private_key').eq('id', 1).maybeSingle()).data
    }
    if (!cles) return rep({ erreur: 'Clés indisponibles.' }, 500)
    if (evenement === 'cle') return rep({ publicKey: cles.public_key })
    webpush.setVapidDetails('mailto:contact@artikoapp.fr', cles.public_key, cles.private_key)

    // Le patron, et les assistants qui ont le droit sur ce sujet
    const gestionnaires = async (entreprise_id: string, module: string) => {
      const { data } = await admin.from('membres').select('user_id, email, role, droits').eq('entreprise_id', entreprise_id).in('role', ['patron', 'assistant']).eq('actif', true)
      return (data ?? []).filter(m => m.role === 'patron' || (m.droits ?? []).includes(module)).map(m => ({ user_id: m.user_id as string | null, email: m.email as string | null }))
    }

    // Qui prévenir, et quoi dire
    let destinataires: { user_id: string | null; email: string | null }[] = []
    let titre = '', texte = '', url = '/', bouton = 'Ouvrir Artiko', avecMail = true

    if (evenement === 'test') {
      destinataires = [{ user_id: moi.id, email: null }]
      titre = 'Notifications activées'; texte = 'Tu recevras ici les nouveautés de tes chantiers.'; avecMail = false
    } else if (evenement === 'affectation' || evenement === 'avancement') {
      const { data: ch } = await db.from('chantiers').select('id, nom, adresse, entreprise_id').eq('id', chantier_id).maybeSingle()
      if (!ch) return rep({ erreur: 'Chantier introuvable.' }, 404)
      const { data: moiMembre } = await db.from('membres').select('id, role, prenom').eq('user_id', moi.id).eq('entreprise_id', ch.entreprise_id).eq('actif', true).maybeSingle()
      if (!moiMembre) return rep({ erreur: 'Accès refusé.' }, 403)
      if (evenement === 'affectation') {
        if (!['patron', 'assistant'].includes(moiMembre.role)) return rep({ erreur: 'Accès refusé.' }, 403)
        const { data: aff } = await admin.from('chantier_membres').select('membre_id').eq('chantier_id', ch.id).eq('membre_id', membre_id).maybeSingle()
        if (!aff) return rep({ erreur: 'Salarié non affecté.' }, 400)
        const { data: m } = await admin.from('membres').select('user_id, email, actif').eq('id', membre_id).maybeSingle()
        if (!m?.actif) return rep({ ok: true, envoyes: 0 })
        destinataires = [{ user_id: m.user_id, email: m.email }]
        titre = 'Nouveau chantier'; texte = `Tu es affecté au chantier « ${ch.nom} »${ch.adresse ? ` (${ch.adresse})` : ''}.`
      } else {
        const { data: av } = await admin.from('chantier_avancement').select('pourcentage, membre_id, created_at').eq('chantier_id', ch.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (!av) return rep({ ok: true, envoyes: 0 })
        const { data: auteur } = await admin.from('membres').select('prenom').eq('id', av.membre_id).maybeSingle()
        destinataires = (await gestionnaires(ch.entreprise_id, 'chantiers')).filter(p => p.user_id !== moi.id)
        titre = `${ch.nom} : ${av.pourcentage} %`; texte = `${auteur?.prenom ?? 'Un salarié'} a mis à jour l'avancement du chantier « ${ch.nom} » : ${av.pourcentage} %.`
        url = '/chantiers'
      }
    } else if (evenement === 'absence_demande' || evenement === 'absence_decision') {
      // La lecture passe par les droits de l'appelant : il ne voit que ses absences (salarié) ou celles de son entreprise (patron).
      const { data: ab } = await db.from('absences').select('id, entreprise_id, membre_id, type, moment, debut, fin, heure_debut, heure_fin, motif, statut').eq('id', absence_id).maybeSingle()
      if (!ab) return rep({ erreur: 'Demande introuvable.' }, 404)
      const { data: moiMembre } = await db.from('membres').select('id, role').eq('user_id', moi.id).eq('entreprise_id', ab.entreprise_id).eq('actif', true).maybeSingle()
      if (!moiMembre) return rep({ erreur: 'Accès refusé.' }, 403)
      const { data: sal } = await admin.from('membres').select('user_id, email, prenom, nom').eq('id', ab.membre_id).maybeSingle()
      const d = (x: string) => x.split('-').reverse().join('/')
      const hh = (t: string | null) => (t ?? '').slice(0, 5).replace(':', 'h')
      const quand = ab.moment === 'matin' ? `le ${d(ab.debut)}, le matin` : ab.moment === 'apres_midi' ? `le ${d(ab.debut)}, l'après-midi`
        : ab.moment === 'heures' ? `le ${d(ab.debut)} de ${hh(ab.heure_debut)} à ${hh(ab.heure_fin)}`
        : ab.debut === ab.fin ? `le ${d(ab.debut)}` : `du ${d(ab.debut)} au ${d(ab.fin)}`
      const genre = ab.type === 'conge' ? 'congé' : 'absence'
      url = '/absences'
      if (evenement === 'absence_demande') {
        if (moiMembre.id !== ab.membre_id || ab.statut !== 'demande') return rep({ erreur: 'Accès refusé.' }, 403)
        destinataires = await gestionnaires(ab.entreprise_id, 'absences')
        titre = ab.type === 'conge' ? 'Demande de congé' : 'Absence signalée'
        texte = `${sal?.prenom ?? ''} ${sal?.nom ?? ''} : ${genre} ${quand}${ab.motif ? ` (${ab.motif})` : ''}. À accepter ou refuser.`.trim()
        bouton = 'Répondre à la demande'
      } else {
        if (!['patron', 'assistant'].includes(moiMembre.role) || ab.statut === 'demande') return rep({ erreur: 'Accès refusé.' }, 403)
        destinataires = [{ user_id: sal?.user_id ?? null, email: sal?.email ?? null }]
        titre = ab.statut === 'accepte' ? 'Demande acceptée' : 'Demande refusée'
        texte = `Ton ${genre} ${quand} est ${ab.statut === 'accepte' ? 'accepté' : 'refusé'}.`
        bouton = 'Voir mes demandes'
      }
    } else return rep({ erreur: 'Événement inconnu.' }, 400)

    let envoyes = 0
    for (const d of destinataires) {
      if (d.user_id) {
        const { data: abos } = await admin.from('push_abonnements').select('id, endpoint, p256dh, auth').eq('user_id', d.user_id)
        for (const a of abos ?? []) {
          try {
            await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify({ titre, texte, url }))
            envoyes++
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode
            if (code === 404 || code === 410) await admin.from('push_abonnements').delete().eq('id', a.id)
          }
        }
      }
      if (avecMail && d.email) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: Deno.env.get('MAIL_EXPEDITEUR') ?? 'Artiko <noreply@artikoapp.fr>', to: [d.email], subject: titre, html: mail(titre, texte, bouton, SITE + url) }),
        }).catch(() => {})
      }
    }
    return rep({ ok: true, envoyes })
  } catch {
    return rep({ erreur: 'Erreur.' }, 500)
  }
})
