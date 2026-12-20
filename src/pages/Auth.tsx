import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { modeDemo, supabase } from '../lib/supabase'

export default function Auth({ mode: initial = 'connexion', salarie = false, appli = false }: { mode?: 'connexion' | 'inscription'; salarie?: boolean; appli?: boolean }) {
  const sansSite = salarie || appli
  const [mode, setMode] = useState<'connexion' | 'inscription'>(initial)
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [msg, setMsg] = useState('')
  const [occupe, setOccupe] = useState(false)
  // Salarié : pas d'invitation valide, pas de création de compte.
  const [invit, setInvit] = useState<'attente' | 'ok' | 'non'>(salarie ? 'attente' : 'ok')
  const [versConnexion, setVersConnexion] = useState(false)
  const [accueil, setAccueil] = useState<{ prenom?: string; entreprise?: string }>({})
  useEffect(() => {
    if (!salarie) return
    let c: string | null = null
    try { c = localStorage.getItem('artiko-code-invitation') } catch { /* rien */ }
    if (!c) { setInvit('non'); return }
    supabase.rpc('verifier_invitation', { p_code: c }).then(({ data }) => {
      const r = data as { valide?: boolean; prenom?: string; entreprise?: string } | null
      if (r?.valide) { setAccueil(r); setInvit('ok') } else setInvit('non')
    })
  }, [salarie])

  async function envoyer(e: FormEvent) {
    e.preventDefault(); setOccupe(true); setMsg('')
    const { error, data } = mode === 'connexion'
      ? await supabase.auth.signInWithPassword({ email, password: mdp })
      : await supabase.auth.signUp({ email, password: mdp })
    if (error) setMsg(error.message)
    else if (mode === 'inscription' && !data.session) setMsg('Compte créé : confirmez votre adresse via le mail reçu, puis connectez-vous.')
    setOccupe(false)
  }

  async function google() {
    setMsg('')
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
    if (error) setMsg(error.message)
  }

  if (salarie && versConnexion) return <Auth appli />
  if (salarie && invit !== 'ok') return <div className="centre"><div className="carte">
    <h1>Artiko</h1>
    {invit === 'attente'
      ? <p className="sous">Vérification de ton invitation…</p>
      : <><p className="alerte">Cette invitation n’est plus valable.</p>
          <p className="sous">On ne peut pas créer un compte salarié tout seul : c’est ton patron qui t’envoie une invitation. Demande-lui de t’en renvoyer une depuis Artiko, puis ouvre le nouveau lien.</p>
          <button type="button" className="lien" onClick={() => setVersConnexion(true)}>J’ai déjà un compte : me connecter</button></>}
  </div></div>
  return (
    <div className="centre"><form className="carte" onSubmit={envoyer}>
      <h1>Artiko</h1>
      <p className="sous">{salarie ? `${accueil.prenom ? `Bonjour ${accueil.prenom}, ` : ''}${accueil.entreprise ?? 'ton équipe'} t’a invité. Crée ton compte pour voir tes chantiers.` : appli ? 'Connecte-toi pour voir tes chantiers, tes plans et ton planning.' : 'La gestion de votre entreprise du bâtiment, au même endroit.'}</p>
      <button type="button" className="google" onClick={google}>
        <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
        Continuer avec Google
      </button>
      <div className="separateur">ou</div>
      <label>Adresse e-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Mot de passe<input type="password" required minLength={8} value={mdp} onChange={e => setMdp(e.target.value)} /></label>
      {msg && <p className="alerte">{msg}</p>}
      <button className="primaire" disabled={occupe}>{mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}</button>
      {mode === 'inscription' && !sansSite && <p className="sous">14 jours d'essai gratuit, sans carte bancaire.</p>}
      {!appli && <button type="button" className="lien" onClick={() => setMode(mode === 'connexion' ? 'inscription' : 'connexion')}>
        {mode === 'connexion' ? 'Pas encore de compte ? Créer un compte' : 'Déjà un compte ? Se connecter'}
      </button>}
      {appli && <p className="sous">Pas de compte ? Ton patron t’envoie une invitation par mail ou SMS : ouvre le lien reçu.</p>}
      {modeDemo && <div className="demo-acces">
        <p className="sous">Version de démonstration : entre directement avec un compte d'exemple.</p>
        <button type="button" onClick={() => supabase.auth.signInWithPassword({ email: 'patron@demo.artiko.fr', password: 'demo' })}>Voir l'espace patron</button>
        <button type="button" onClick={() => supabase.auth.signInWithPassword({ email: 'salarie@demo.artiko.fr', password: 'demo' })}>Voir l'espace salarié</button>
      </div>}
      {!sansSite && <Link className="lien" to="/">← Retour à l'accueil</Link>}
    </form></div>
  )
}
