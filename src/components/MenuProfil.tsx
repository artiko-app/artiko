import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { activerNotifications, pushPossible } from '../lib/push'
import type { Membre } from '../lib/types'

/** Pastille « profil » en haut à droite de l'appli salarié : infos, notifications, aide, déconnexion. */
export default function MenuProfil({ membre, entreprise, chef }: { membre: Membre; entreprise: string; chef?: string }) {
  const [ouvert, setOuvert] = useState(false); const [msg, setMsg] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false) }
    document.addEventListener('mousedown', f); document.addEventListener('touchstart', f as never)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('touchstart', f as never) }
  }, [])
  const ini = ((membre.prenom?.[0] ?? '') + (membre.nom?.[0] ?? '')).toUpperCase() || '?'
  const notifs = pushPossible() ? Notification.permission : 'indisponible'
  return <div className="profil" ref={ref}>
    <button className="profil-pastille" aria-label="Mon profil" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{ini}</button>
    {ouvert && <div className="profil-menu" role="menu">
      <div className="profil-entete">
        <b>{membre.prenom} {membre.nom}</b>
        <span>{[membre.poste, entreprise].filter(Boolean).join(' · ')}</span>
        {chef && <span>Chef d’équipe : {chef}</span>}
      </div>
      {notifs === 'default' && <button role="menuitem" onClick={async () => { const e = await activerNotifications(); setMsg(e || 'Notifications activées.'); }}>🔔 Activer les notifications</button>}
      {notifs === 'granted' && <div className="profil-info">🔔 Notifications activées</div>}
      {notifs === 'denied' && <div className="profil-info">🔕 Notifications bloquées dans les réglages du téléphone</div>}
      <Link role="menuitem" to="/installer" onClick={() => setOuvert(false)}>📲 Installer l’appli (guide)</Link>
      <Link role="menuitem" to="/confidentialite" onClick={() => setOuvert(false)}>🔒 Confidentialité</Link>
      {msg && <div className="profil-info">{msg}</div>}
      <button role="menuitem" className="profil-sortie" onClick={() => supabase.auth.signOut()}>⎋ Se déconnecter</button>
    </div>}
  </div>
}
