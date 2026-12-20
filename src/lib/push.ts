import { modeDemo, supabase } from './supabase'

export const pushPossible = () => !modeDemo && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const versCle = (b64: string) => {
  const s = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(s); return Uint8Array.from(raw, c => c.charCodeAt(0))
}

/** Demande l'autorisation, abonne cet appareil et l'enregistre. Renvoie un message d'erreur, ou '' si tout va bien. */
export async function activerNotifications(): Promise<string> {
  if (!pushPossible()) return 'Ce téléphone ne permet pas les notifications ici.'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'Notifications refusées. Tu peux les autoriser dans les réglages du téléphone.'
  const { data, error } = await supabase.functions.invoke('notifier', { body: { evenement: 'cle' } })
  const cle = (data as { publicKey?: string } | null)?.publicKey
  if (error || !cle) return 'Impossible d’activer les notifications pour le moment.'
  const reg = await navigator.serviceWorker.ready
  let abo = await reg.pushManager.getSubscription()
  if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versCle(cle) })
  const j = abo.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error: e2 } = await supabase.rpc('enregistrer_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
  if (e2) return 'Enregistrement impossible : ' + e2.message
  supabase.functions.invoke('notifier', { body: { evenement: 'test' } }).catch(() => {})
  return ''
}

/** Prévient les personnes concernées (e-mail + push). Sans attente : si ça échoue, rien ne bloque l'appli. */
export function notifier(evenement: 'affectation' | 'avancement' | 'absence_demande' | 'absence_decision', params: { chantier_id?: string; membre_id?: string; absence_id?: string }) {
  supabase.functions.invoke('notifier', { body: { evenement, ...params } }).catch(() => {})
}
