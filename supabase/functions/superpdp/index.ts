// Passerelle Artiko → Super PDP (plateforme agréée de facturation électronique).
// Phase test : réservée au compte admin Artiko, avec l'application Super PDP « bac à sable » (client credentials).
//   { action: 'connexion' }                        -> teste l'identifiant/secret et lit l'entreprise de test
//   { action: 'facture_test' }                     -> génère une facture de test (Factur-X) et l'envoie
//   { action: 'valider', pdf_base64 }              -> fait vérifier un PDF Factur-X par Super PDP (sans l'envoyer)
//   { action: 'statut', id }                       -> lit une facture envoyée et ses événements
// Secrets Supabase : SUPERPDP_CLIENT_ID, SUPERPDP_CLIENT_SECRET (jamais dans le code ni dans le navigateur).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const rep = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const API = Deno.env.get('SUPERPDP_API') ?? 'https://api.superpdp.tech'

async function jeton(): Promise<string> {
  const id = Deno.env.get('SUPERPDP_CLIENT_ID'), secret = Deno.env.get('SUPERPDP_CLIENT_SECRET')
  if (!id || !secret) throw new Error('Secrets SUPERPDP_CLIENT_ID / SUPERPDP_CLIENT_SECRET manquants dans Supabase.')
  const r = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + btoa(`${id}:${secret}`) },
    body: 'grant_type=client_credentials' })
  const t = await r.text()
  if (!r.ok) throw new Error(`Connexion refusée par Super PDP (${r.status}) : ${t.slice(0, 300)}`)
  const j = JSON.parse(t)
  if (!j.access_token) throw new Error('Super PDP n’a pas renvoyé de jeton.')
  return j.access_token as string
}
async function appel(chemin: string, jetonAcces: string, init: RequestInit = {}) {
  const r = await fetch(API + chemin, { ...init, headers: { Authorization: `Bearer ${jetonAcces}`, ...(init.headers ?? {}) } })
  const texte = await r.text()
  let corps: unknown = texte; try { corps = JSON.parse(texte) } catch { /* texte brut */ }
  return { http: r.status, corps, entetes: r.headers.get('content-type') ?? '', brut: texte }
}
const octets = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const { action, pdf_base64, id } = await req.json()
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: u } = await db.auth.getUser()
    if (!u?.user) return rep({ erreur: 'Non connecté.' }, 401)
    const { data: admin } = await db.rpc('suis_admin_artiko')
    if (admin !== true) return rep({ erreur: 'Réservé à l’administrateur Artiko.' }, 403)

    const t = await jeton()
    if (action === 'connexion') {
      const s = await appel('/v1.beta/companies/me', t)
      return rep({ http: s.http, entreprise: s.corps })
    }
    if (action === 'facture_test') {
      const g = await fetch(`${API}/v1.beta/invoices/generate_test_invoice?format=factur-x`, { headers: { Authorization: `Bearer ${t}` } })
      if (!g.ok) return rep({ erreur: `Génération impossible (${g.status}) : ${(await g.text()).slice(0, 300)}` }, 502)
      const pdf = new Uint8Array(await g.arrayBuffer())
      const ext = `artiko-test-${Date.now()}`
      const e = await appel(`/v1.beta/invoices?external_id=${ext}`, t, { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: pdf })
      return rep({ http: e.http, reponse: e.corps, external_id: ext })
    }
    if (action === 'valider') {
      if (typeof pdf_base64 !== 'string' || pdf_base64.length < 100) return rep({ erreur: 'PDF manquant.' }, 400)
      const v = await appel('/v1.beta/validation_reports', t, { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: octets(pdf_base64) })
      return rep({ http: v.http, rapport: v.corps })
    }
    if (action === 'statut') {
      if (!/^\d+$/.test(String(id))) return rep({ erreur: 'Identifiant invalide.' }, 400)
      const s = await appel(`/v1.beta/invoices/${id}`, t)
      const ev = await appel(`/v1.beta/invoice_events?invoice_id=${id}`, t)
      const resume = (s.corps as { events?: unknown })?.events ?? null
      return rep({ http: s.http, evenements_facture: resume, http_evenements: ev.http, evenements: ev.corps })
    }
    return rep({ erreur: 'Action inconnue.' }, 400)
  } catch (e) {
    return rep({ erreur: (e as Error).message }, 500)
  }
})
