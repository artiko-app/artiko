import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { modeDemo, supabase } from '../lib/supabase'

export default function Auth({ mode: initial = 'connexion' }: { mode?: 'connexion' | 'inscription' }) {
  const [mode, setMode] = useState<'connexion' | 'inscription'>(initial)
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [msg, setMsg] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function envoyer(e: FormEvent) {
    e.preventDefault(); setOccupe(true); setMsg('')
    const { error, data } = mode === 'connexion'
      ? await supabase.auth.signInWithPassword({ email, password: mdp })
      : await supabase.auth.signUp({ email, password: mdp })
    if (error) setMsg(error.message)
    else if (mode === 'inscription' && !data.session) setMsg('Compte créé : confirmez votre adresse via le mail reçu, puis connectez-vous.')
    setOccupe(false)
  }

  return (
    <div className="centre"><form className="carte" onSubmit={envoyer}>
      <h1>Artiko</h1>
      <p className="sous">La gestion de votre entreprise du bâtiment, au même endroit.</p>
      <label>Adresse e-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Mot de passe<input type="password" required minLength={8} value={mdp} onChange={e => setMdp(e.target.value)} /></label>
      {msg && <p className="alerte">{msg}</p>}
      <button className="primaire" disabled={occupe}>{mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}</button>
      {mode === 'inscription' && <p className="sous">14 jours d'essai gratuit, sans carte bancaire.</p>}
      <button type="button" className="lien" onClick={() => setMode(mode === 'connexion' ? 'inscription' : 'connexion')}>
        {mode === 'connexion' ? 'Pas encore de compte ? Créer un compte' : 'Déjà un compte ? Se connecter'}
      </button>
      {modeDemo && <div className="demo-acces">
        <p className="sous">Version de démonstration : entre directement avec un compte d'exemple.</p>
        <button type="button" onClick={() => supabase.auth.signInWithPassword({ email: 'patron@demo.artiko.fr', password: 'demo' })}>Voir l'espace patron</button>
        <button type="button" onClick={() => supabase.auth.signInWithPassword({ email: 'salarie@demo.artiko.fr', password: 'demo' })}>Voir l'espace salarié</button>
      </div>}
      <Link className="lien" to="/">← Retour à l'accueil</Link>
    </form></div>
  )
}
