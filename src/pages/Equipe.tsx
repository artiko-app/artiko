import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Abonnement, Membre, Plan } from '../lib/types'

export default function Equipe() {
  const { entreprise } = useSession()
  const [membres, setMembres] = useState<Membre[]>([])
  const [abo, setAbo] = useState<Abonnement | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [f, setF] = useState({ prenom: '', nom: '', poste: '', telephone: '', email: '', fonction: 'ouvrier', chef_id: '' })
  const [invits, setInvits] = useState<{ code: string; membre_id: string; telephone: string | null; email: string | null }[]>([])
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('')

  async function charger() {
    setMembres(((await supabase.from('membres').select('*').order('created_at')).data ?? []) as Membre[])
    setInvits(((await supabase.from('invitations').select('code, membre_id, telephone, email').eq('utilisee', false)).data ?? []) as typeof invits)
    const { data: a } = await supabase.from('abonnements').select('*').maybeSingle()
    setAbo(a as Abonnement | null)
    if (a) setPlan(((await supabase.from('plans').select('*').eq('code', a.plan_code).single()).data) as Plan)
  }
  useEffect(() => { charger() }, [])

  const lien = window.location.origin
  const messageInstall = (c?: string) => `Bonjour, voici Artiko, notre appli pour les chantiers (chantier, plans, planning, photos, congés).\n\n1) Ouvre ce lien sur ton téléphone et crée ton compte : ${c ? `${lien}/rejoindre?code=${c}` : lien}\n${c ? `(Code d'invitation si besoin : ${c})\n2)` : '2)'} Installe l'appli sur ton écran d'accueil : iPhone (Safari) → bouton Partager → « Sur l'écran d'accueil » ; Android (Chrome) → menu ⋮ → « Installer l'application ».`
  const [copie, setCopie] = useState(false); const [coord, setCoord] = useState({ telephone: '', email: '' })
  const international = (t: string) => { const n = t.replace(/[^\d+]/g, ''); return n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.startsWith('0') ? '33' + n.slice(1) : n }
  const liens = (c: string, tel?: string | null, mail?: string | null) => <>
    {tel && <><a href={`sms:${tel.replace(/\s+/g, '')}?&body=${encodeURIComponent(messageInstall(c))}`}><button>SMS</button></a>{' '}<a href={`https://wa.me/${international(tel)}?text=${encodeURIComponent(messageInstall(c))}`} target="_blank" rel="noreferrer"><button>WhatsApp</button></a>{' '}</>}
    {mail && <><a href={`mailto:${mail}?subject=${encodeURIComponent('Ton accès Artiko')}&body=${encodeURIComponent(messageInstall(c))}`}><button>E-mail</button></a>{' '}</>}
    {!tel && !mail && <span className="sous">Pas de téléphone ni d'e-mail.</span>}</>
  async function copier(c?: string) { try { await navigator.clipboard.writeText(messageInstall(c)); setCopie(true); setTimeout(() => setCopie(false), 3000) } catch { setMsg('Copie impossible : sélectionne le texte et copie-le à la main.') } }

  const salaries = membres.filter(m => m.role === 'salarie' && m.actif)
  const chefs = salaries.filter(m => m.fonction === 'chef')
  const LIBELLE: Record<string, string> = { ouvrier: 'Salarié', chef: 'Chef d\'équipe', interimaire: 'Intérimaire' }
  async function changer(id: string, patch: Partial<Membre>) { await supabase.from('membres').update(patch).eq('id', id); charger() }

  async function inviter(e: FormEvent) {
    e.preventDefault(); setMsg(''); setCode('')
    const { data, error } = await supabase.rpc('inviter_salarie', {
      p_entreprise: entreprise!.id, p_prenom: f.prenom, p_nom: f.nom, p_poste: f.poste })
    if (error) return setMsg(error.message)
    const tel = f.telephone.trim(), mail = f.email.trim()
    if (tel || mail) await supabase.from('invitations').update({ telephone: tel || null, email: mail || null }).eq('code', data as string)
    if (f.fonction !== 'ouvrier' || f.chef_id) {
      const { data: inv } = await supabase.from('invitations').select('membre_id').eq('code', data as string).maybeSingle()
      if (inv) await supabase.from('membres').update({ fonction: f.fonction, chef_id: f.fonction === 'chef' ? null : (f.chef_id || null) }).eq('id', (inv as { membre_id: string }).membre_id)
    }
    if (mail) {
      const { error: errMail } = await supabase.functions.invoke('envoyer-invitation', { body: { code: data } })
      setMsg(errMail ? 'Le mail n’a pas pu partir. Envoie le code par SMS, WhatsApp ou copie le message.' : `Mail d’invitation envoyé à ${mail}.`)
    }
    setCode(data as string); setCoord({ telephone: tel, email: mail }); setF({ prenom: '', nom: '', poste: '', telephone: '', email: '', fonction: 'ouvrier', chef_id: '' }); charger()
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
      <select value={f.fonction} onChange={e => setF({ ...f, fonction: e.target.value, chef_id: e.target.value === 'chef' ? '' : f.chef_id })}>
        <option value="ouvrier">Salarié</option><option value="chef">Chef d'équipe</option><option value="interimaire">Intérimaire</option></select>
      {f.fonction !== 'chef' && <select value={f.chef_id} onChange={e => setF({ ...f, chef_id: e.target.value })}>
        <option value="">Chef d'équipe : aucun</option>{chefs.map(c => <option key={c.id} value={c.id}>Chef : {c.prenom} {c.nom}</option>)}</select>}
      <input type="tel" placeholder="Téléphone (pour lui envoyer l'invitation)" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input type="email" placeholder="E-mail (facultatif)" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <button className="primaire">Inviter</button>
    </form>
    {msg && <p className="alerte">{msg}</p>}
    {code && <div className="bloc"><p className="ok">Code d'invitation à transmettre au salarié (valable 7 jours) : <b>{code}</b></p>
      <p className="sous" style={{ whiteSpace: 'pre-line' }}>{messageInstall(code)}</p>
      <button className="primaire" onClick={() => copier(code)}>{copie ? 'Copié ✓' : 'Copier le message'}</button>{' '}
      {liens(code, coord.telephone, coord.email)}</div>}
    {salaries.length > 0 && <p className="sous">Les salariés déjà inscrits n'ont qu'à installer l'appli : <button className="lien" onClick={() => copier()}>{copie ? 'Message copié ✓' : 'copier le message d\'installation'}</button>.</p>}
    {(() => {
      const ligne = (m: Membre) => <div className="ligne" key={m.id}>
        <div><b>{m.prenom} {m.nom}</b> <span className={'pastille ' + (m.fonction ?? '')}>{m.role === 'patron' ? 'patron' : LIBELLE[m.fonction ?? 'ouvrier']}</span>
          <div className="sous">{[m.poste, m.user_id ? m.email : 'invitation en attente'].filter(Boolean).join(' · ')}</div></div>
        <div className="actions">
          {!m.user_id && invits.find(i => i.membre_id === m.id) && (() => { const i = invits.find(x => x.membre_id === m.id)!; return liens(i.code, i.telephone, i.email) })()}
          {m.role === 'salarie' && <select aria-label="Fonction" value={m.fonction ?? 'ouvrier'} onChange={e => changer(m.id, { fonction: e.target.value as Membre['fonction'], ...(e.target.value === 'chef' ? { chef_id: null } : {}) })}>
            <option value="ouvrier">Salarié</option><option value="chef">Chef d'équipe</option><option value="interimaire">Intérimaire</option></select>}
          {m.role === 'salarie' && m.fonction !== 'chef' && <select aria-label="Chef d'équipe" value={m.chef_id ?? ''} onChange={e => changer(m.id, { chef_id: e.target.value || null })}>
            <option value="">Sans chef</option>{chefs.map(c => <option key={c.id} value={c.id}>Chef : {c.prenom}</option>)}</select>}
          {m.role === 'salarie' && <button onClick={() => desactiver(m.id)}>Désactiver</button>}</div>
      </div>
      const actifs = membres.filter(m => m.actif)
      const patrons = actifs.filter(m => m.role === 'patron')
      const sansChef = salaries.filter(m => m.fonction !== 'chef' && !chefs.some(c => c.id === m.chef_id))
      return <>
        {patrons.map(ligne)}
        {chefs.map(c => <div className="equipe-groupe" key={c.id}>
          <h3>Équipe de {c.prenom} {c.nom}</h3>
          {ligne(c)}
          <div className="equipe-membres">{salaries.filter(m => m.chef_id === c.id).map(ligne)}
            {salaries.filter(m => m.chef_id === c.id).length === 0 && <p className="sous">Personne dans cette équipe pour l'instant.</p>}</div>
        </div>)}
        {sansChef.length > 0 && <div className="equipe-groupe"><h3>Sans chef d'équipe</h3>{sansChef.map(ligne)}</div>}
      </>
    })()}
  </>
}
