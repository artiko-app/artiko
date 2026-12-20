import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

interface EvtInstall extends Event { prompt: () => Promise<void> }
const CLE = 'artiko-install-masque'
const lire = () => { try { return localStorage.getItem(CLE) === '1' } catch { return false } }
const ecrire = () => { try { localStorage.setItem(CLE, '1') } catch { /* stockage indisponible */ } }

export const dejaInstallee = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const sousIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** Bandeau pour le salarié : installer Artiko sur l'écran d'accueil du téléphone. */
export default function InstallerAppli() {
  const [evt, setEvt] = useState<EvtInstall | null>(null)
  const [masque, setMasque] = useState(lire())
  useEffect(() => {
    const f = (e: Event) => { e.preventDefault(); setEvt(e as EvtInstall) }
    window.addEventListener('beforeinstallprompt', f); return () => window.removeEventListener('beforeinstallprompt', f)
  }, [])
  if (masque || dejaInstallee()) return null
  const fermer = () => { ecrire(); setMasque(true) }
  return <div className="bandeau-install">
    <div>📲 <b>Installe Artiko sur ton téléphone</b> pour voir ton chantier et tes plans en un geste.</div>
    {evt && <button className="primaire" onClick={async () => { await evt.prompt(); setEvt(null); fermer() }}>Installer</button>}
    {!evt && <Link to="/installer"><button>Comment faire ?</button></Link>}
    <button className="lien" onClick={fermer}>Plus tard</button>
  </div>
}
