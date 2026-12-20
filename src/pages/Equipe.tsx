import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Abonnement, Membre, Plan } from '../lib/types'

/** Pictogramme bleu : 1, 2 ou 3 personnages selon la taille de l'équipe (chef compris). */
function IconeEquipe({ n }: { n: number }) {
  const k = Math.min(3, Math.max(1, n))
  const pos = k === 1 ? [36] : k === 2 ? [26, 46] : [20, 52, 36]
  const pers = (x: number, grand: boolean, i: number) => {
    const e = grand ? 1 : 0.86
    return <g key={i} transform={`translate(${x} ${grand ? 0 : 2}) scale(${e})`} transform-origin={`${x} 20`}>
      <circle cx="0" cy="11" r="7" fill={grand ? '#3b82f6' : '#2563eb'} stroke="#0f1115" strokeWidth="2" />
      <path d="M-12 36c0-8 5-13 12-13s12 5 12 13z" fill={grand ? '#60a5fa' : '#3b82f6'} stroke="#0f1115" strokeWidth="2" />
    </g>
  }
  return <svg className="eq-icone" viewBox="0 0 72 38" role="img" aria-label={`${n} personne${n > 1 ? 's' : ''}`}>
    {pos.map((x, i) => pers(x, k === 1 || i === pos.length - 1 && k === 3 || k === 2, i))}
  </svg>
}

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
  async function desactiver(m: Membre) {
    if (confirm(`Retirer ${m.prenom} de l'équipe ? Il ne pourra plus se connecter, mais ses heures et son historique sont gardés.`)) { await supabase.from('membres').update({ actif: false }).eq('id', m.id); charger() }
  }
  async function reactiver(m: Membre) {
    const { error } = await supabase.from('membres').update({ actif: true }).eq('id', m.id)
    setMsg(error ? error.message : ''); charger()
  }
  async function supprimer(m: Membre) {
    if (!confirm(`Supprimer définitivement ${m.prenom} ${m.nom} ?\n\nSes heures, absences, signalements et affectations aux chantiers seront effacés. Cette action est irréversible.\n\nPour garder l'historique, annule et choisis plutôt « Retirer de l'équipe ».`)) return
    const { error } = await supabase.from('membres').delete().eq('id', m.id)
    setMsg(error ? error.message : `${m.prenom} ${m.nom} a été supprimé.`); charger()
  }

  return <>
    <h1>Équipe</h1>
    {plan && <p className="sous">Formule <b>{plan.nom}</b> : {salaries.length} / {plan.max_salaries} salarié(s).
      {abo?.statut === 'essai' && ' Essai gratuit en cours.'}</p>}
    <details className="eq-inviter" open={salaries.length === 0}><summary>＋ Inviter un salarié</summary>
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
      <button className="primaire">Envoyer l’invitation</button>
    </form></details>
    {msg && <p className="alerte">{msg}</p>}
    {code && <div className="bloc"><p className="ok">Code d'invitation à transmettre au salarié (valable 7 jours) : <b>{code}</b></p>
      <p className="sous" style={{ whiteSpace: 'pre-line' }}>{messageInstall(code)}</p>
      <button className="primaire" onClick={() => copier(code)}>{copie ? 'Copié ✓' : 'Copier le message'}</button>{' '}
      {liens(code, coord.telephone, coord.email)}</div>}
    {salaries.length > 0 && <p className="sous">Les salariés déjà inscrits n'ont qu'à installer l'appli : <button className="lien" onClick={() => copier()}>{copie ? 'Message copié ✓' : 'copier le message d\'installation'}</button>.</p>}
    {(() => {
      const ini = (m: Membre) => ((m.prenom[0] ?? '') + (m.nom[0] ?? '')).toUpperCase()
      const ligne = (m: Membre) => {
        const inv = invits.find(x => x.membre_id === m.id)
        const attente = m.role === 'salarie' && !m.user_id
        return <div className={'eq-carte' + (m.actif ? '' : ' inactif')} key={m.id}>
          <div className="eq-haut">
            <span className={'eq-av ' + (m.fonction ?? '')}>{ini(m)}</span>
            <div className="eq-id"><b>{m.prenom} {m.nom}</b>
              <span className="sous">{[m.poste, m.user_id ? m.email : null].filter(Boolean).join(' · ') || ' '}</span></div>
            <span className={'pastille ' + (m.fonction ?? '')}>{m.role === 'patron' ? 'patron' : LIBELLE[m.fonction ?? 'ouvrier']}</span>
          </div>
          {m.role === 'salarie' && <div className={'eq-etat ' + (!m.actif ? 'off' : attente ? 'att' : 'ok')}>{!m.actif ? '⏸ Retiré de l’équipe' : attente ? '⏳ Invitation envoyée, compte pas encore créé' : '✅ Inscrit sur l’appli'}</div>}
          {attente && inv && m.actif && <div className="eq-envoi">{liens(inv.code, inv.telephone, inv.email)}</div>}
          {m.role === 'salarie' && m.actif && <div className="eq-reglages">
            <select aria-label="Fonction" value={m.fonction ?? 'ouvrier'} onChange={e => changer(m.id, { fonction: e.target.value as Membre['fonction'], ...(e.target.value === 'chef' ? { chef_id: null } : {}) })}>
              <option value="ouvrier">Salarié</option><option value="chef">Chef d'équipe</option><option value="interimaire">Intérimaire</option></select>
            {m.fonction !== 'chef' && <select aria-label="Chef d'équipe" value={m.chef_id ?? ''} onChange={e => changer(m.id, { chef_id: e.target.value || null })}>
              <option value="">Sans chef</option>{chefs.map(c => <option key={c.id} value={c.id}>Chef : {c.prenom}</option>)}</select>}
          </div>}
          {m.role === 'salarie' && <div className="eq-actions">
            {m.actif ? <button onClick={() => desactiver(m)}>Retirer de l’équipe</button> : <button className="primaire" onClick={() => reactiver(m)}>Réactiver</button>}
            <button className="danger" onClick={() => supprimer(m)}>🗑 Supprimer</button></div>}
        </div>
      }
      const actifs = membres.filter(m => m.actif)
      const patrons = actifs.filter(m => m.role === 'patron')
      const retires = membres.filter(m => !m.actif && m.role === 'salarie')
      const sansChef = salaries.filter(m => m.fonction !== 'chef' && !chefs.some(c => c.id === m.chef_id))
      return <>
        <h2 className="eq-titre">Mon équipe <span className="pastille">{salaries.length}</span></h2>
        {patrons.map(ligne)}
        {chefs.map(c => <div className="equipe-groupe" key={c.id}>
          <h3><IconeEquipe n={1 + salaries.filter(m => m.chef_id === c.id).length} />Équipe de {c.prenom} {c.nom}<span className="sous">{1 + salaries.filter(m => m.chef_id === c.id).length} pers.</span></h3>
          {ligne(c)}
          <div className="equipe-membres">{salaries.filter(m => m.chef_id === c.id).map(ligne)}
            {salaries.filter(m => m.chef_id === c.id).length === 0 && <p className="sous">Personne dans cette équipe pour l'instant.</p>}</div>
        </div>)}
        {sansChef.length > 0 && <div className="equipe-groupe"><h3><IconeEquipe n={sansChef.length} />Sans chef d'équipe<span className="sous">{sansChef.length} pers.</span></h3>{sansChef.map(ligne)}</div>}
        {salaries.length === 0 && <p className="sous">Aucun salarié pour le moment. Invite le premier avec le formulaire ci-dessus.</p>}
        {retires.length > 0 && <details className="eq-retires"><summary>Anciens salariés ({retires.length})</summary>{retires.map(ligne)}</details>}
      </>
    })()}
  </>
}
