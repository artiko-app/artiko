import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Abonnement, Membre, Plan } from '../lib/types'

export default function Equipe() {
  const { entreprise } = useSession()
  const [membres, setMembres] = useState<Membre[]>([])
  const [abo, setAbo] = useState<Abonnement | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [f, setF] = useState({ prenom: '', nom: '', poste: '' })
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('')

  async function charger() {
    setMembres(((await supabase.from('membres').select('*').order('created_at')).data ?? []) as Membre[])
    const { data: a } = await supabase.from('abonnements').select('*').maybeSingle()
    setAbo(a as Abonnement | null)
    if (a) setPlan(((await supabase.from('plans').select('*').eq('code', a.plan_code).single()).data) as Plan)
  }
  useEffect(() => { charger() }, [])

  const lien = window.location.origin
  const messageInstall = (c?: string) => `Bonjour, voici Artiko, notre appli pour les chantiers (pointage, planning, photos, congés).\n\n1) Ouvre ce lien sur ton téléphone : ${lien}\n${c ? `2) Crée ton compte, choisis « J'ai un code d'invitation » et entre ce code : ${c}\n3)` : '2)'} Installe l'appli sur ton écran d'accueil : iPhone (Safari) → bouton Partager → « Sur l'écran d'accueil » ; Android (Chrome) → menu ⋮ → « Installer l'application ».`
  const [copie, setCopie] = useState(false)
  async function copier(c?: string) { try { await navigator.clipboard.writeText(messageInstall(c)); setCopie(true); setTimeout(() => setCopie(false), 3000) } catch { setMsg('Copie impossible : sélectionne le texte et copie-le à la main.') } }

  const salaries = membres.filter(m => m.role === 'salarie' && m.actif)

  async function inviter(e: FormEvent) {
    e.preventDefault(); setMsg(''); setCode('')
    const { data, error } = await supabase.rpc('inviter_salarie', {
      p_entreprise: entreprise!.id, p_prenom: f.prenom, p_nom: f.nom, p_poste: f.poste })
    if (error) setMsg(error.message); else { setCode(data as string); setF({ prenom: '', nom: '', poste: '' }); charger() }
  }
  async function desactiver(id: string) {
    if (confirm('Désactiver ce salarié ? Il ne pourra plus se connecter.')) { await supabase.from('membres').update({ actif: false }).eq('id', id); charger() }
  }

  return <>
    <h1>Équipe</h1>
    {plan && <p className="sous">Formule <b>{plan.nom}</b> : {salaries.length} / {plan.max_salaries} salarié(s).
      {abo?.statut === 'essai' && ' Essai gratuit en cours.'}</p>}
    <form className="grille" onSubmit={inviter}>
      <input required placeholder="Prénom" value={f.prenom} onChange={e => setF({ ...f, prenom: e.target.value })} />
      <input required placeholder="Nom" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <input placeholder="Poste (maçon, électricien…)" value={f.poste} onChange={e => setF({ ...f, poste: e.target.value })} />
      <button className="primaire">Inviter</button>
    </form>
    {msg && <p className="alerte">{msg}</p>}
    {code && <div className="bloc"><p className="ok">Code d'invitation à transmettre au salarié (valable 7 jours) : <b>{code}</b></p>
      <p className="sous" style={{ whiteSpace: 'pre-line' }}>{messageInstall(code)}</p>
      <button className="primaire" onClick={() => copier(code)}>{copie ? 'Copié ✓' : 'Copier le message'}</button>{' '}
      <a href={`sms:?&body=${encodeURIComponent(messageInstall(code))}`}><button>Envoyer par SMS</button></a>{' '}
      <a href={`https://wa.me/?text=${encodeURIComponent(messageInstall(code))}`} target="_blank" rel="noreferrer"><button>WhatsApp</button></a></div>}
    {salaries.length > 0 && <p className="sous">Les salariés déjà inscrits n'ont qu'à installer l'appli : <button className="lien" onClick={() => copier()}>{copie ? 'Message copié ✓' : 'copier le message d\'installation'}</button>.</p>}
    {membres.filter(m => m.actif).map(m => <div className="ligne" key={m.id}>
      <div><b>{m.prenom} {m.nom}</b> <span className="pastille">{m.role}</span>
        <div className="sous">{[m.poste, m.user_id ? m.email : 'invitation en attente'].filter(Boolean).join(' · ')}</div></div>
      {m.role === 'salarie' && <button onClick={() => desactiver(m.id)}>Désactiver</button>}
    </div>)}
  </>
}
