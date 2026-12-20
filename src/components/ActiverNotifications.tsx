import { useState } from 'react'
import { activerNotifications, pushPossible } from '../lib/push'
import { dejaInstallee } from './InstallerAppli'

const CLE = 'artiko-notifs-masque'
const lire = () => { try { return localStorage.getItem(CLE) === '1' } catch { return false } }

/** Bandeau : une fois l'appli installée, proposer d'activer les notifications. */
export default function ActiverNotifications() {
  const [etat, setEtat] = useState<'' | 'ok' | 'masque'>(lire() ? 'masque' : '')
  const [msg, setMsg] = useState(''); const [occupe, setOccupe] = useState(false)
  if (etat === 'masque' || !pushPossible() || !dejaInstallee()) return null
  if (etat === '' && Notification.permission !== 'default') return null
  const plusTard = () => { try { localStorage.setItem(CLE, '1') } catch { /* rien */ } setEtat('masque') }
  if (etat === 'ok') return <div className="bandeau-install"><div>🔔 <b>Notifications activées.</b> Tu seras prévenu des nouveautés de tes chantiers.</div><button className="lien" onClick={() => setEtat('masque')}>OK</button></div>
  return <div className="bandeau-install">
    <div>🔔 <b>Active les notifications</b> pour être prévenu dès qu’il y a du nouveau sur tes chantiers.</div>
    <button className="primaire" disabled={occupe} onClick={async () => { setOccupe(true); const e = await activerNotifications(); setOccupe(false); if (e) setMsg(e); else setEtat('ok') }}>Activer</button>
    <button className="lien" onClick={plusTard}>Plus tard</button>
    {msg && <p className="sous">{msg}</p>}
  </div>
}
