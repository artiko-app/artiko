import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'

export default function Onboarding() {
  const { recharger } = useSession()
  const [choix, setChoix] = useState<'patron' | 'salarie' | null>(null)
  const [ent, setEnt] = useState(''); const [prenom, setPrenom] = useState(''); const [nom, setNom] = useState('')
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('')

  // Salarié arrivé par le lien du mail : il rejoint son entreprise tout de suite, sans rien choisir.
  const [auto, setAuto] = useState(() => { try { return !!localStorage.getItem('artiko-code-invitation') } catch { return false } })
  useEffect(() => {
    let c: string | null = null
    try { c = localStorage.getItem('artiko-code-invitation') } catch { /* rien */ }
    if (!c) return
    supabase.rpc('rejoindre_entreprise', { p_code: c }).then(({ error }) => {
      try { localStorage.removeItem('artiko-code-invitation') } catch { /* rien */ }
      if (error) { setAuto(false); setChoix('salarie'); setCode(c!); setMsg(error.message) } else recharger()
    })
  }, [])

  // Sur un téléphone de salarié (appli installée, ou lien d'invitation reçu), on ne propose jamais de créer une entreprise.
  const [salarieSeul] = useState(() => { try { return localStorage.getItem('artiko-appareil') === 'salarie' || !!localStorage.getItem('artiko-code-invitation') || window.matchMedia?.('(display-mode: standalone)').matches } catch { return false } })

  async function creer(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.rpc('creer_entreprise', { p_nom: ent, p_prenom: prenom, p_nom_patron: nom })
    if (error) setMsg(error.message); else recharger()
  }
  async function rejoindre(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.rpc('rejoindre_entreprise', { p_code: code })
    if (error) setMsg(error.message); else recharger()
  }

  if (auto) return <div className="centre"><div className="carte"><h1>Bienvenue sur Artiko</h1><p className="sous">On prépare ton espace…</p></div></div>
  if (salarieSeul) return <div className="centre"><div className="carte">
    <h1>Artiko</h1>
    <p className="alerte">{msg || 'Ce compte n’est rattaché à aucune entreprise.'}</p>
    <p className="sous">Un compte salarié se crée uniquement avec l’invitation de ton patron. Demande-lui de t’envoyer un nouveau lien, puis ouvre-le.</p>
    <button className="primaire" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
  </div></div>
  return (
    <div className="centre"><div className="carte">
      <h1>Bienvenue sur Artiko</h1>
      {!choix && <>
        <button className="primaire" onClick={() => setChoix('patron')}>Je suis chef d'entreprise</button>
        <button onClick={() => setChoix('salarie')}>J'ai un code d'invitation</button>
        <button className="lien" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </>}
      {choix === 'patron' && <form onSubmit={creer}>
        <label>Nom de l'entreprise<input required value={ent} onChange={e => setEnt(e.target.value)} /></label>
        <label>Votre prénom<input required value={prenom} onChange={e => setPrenom(e.target.value)} /></label>
        <label>Votre nom<input required value={nom} onChange={e => setNom(e.target.value)} /></label>
        <p className="sous">14 jours d'essai gratuit, sans carte bancaire.</p>
        {msg && <p className="alerte">{msg}</p>}
        <button className="primaire">Créer mon espace</button>
      </form>}
      {choix === 'salarie' && <form onSubmit={rejoindre}>
        <label>Code d'invitation<input required value={code} onChange={e => setCode(e.target.value)} placeholder="ex. a1b2c3d4e5" /></label>
        {msg && <p className="alerte">{msg}</p>}
        <button className="primaire">Rejoindre mon entreprise</button>
      </form>}
    </div></div>
  )
}
