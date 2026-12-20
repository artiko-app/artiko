import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Abonnement, Equipe as EquipeT, Membre, Plan } from '../lib/types'
import { useDialogues } from '../lib/dialogues'
import Assistants from '../components/Assistants'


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

const LIBELLE: Record<string, string> = { ouvrier: 'Salarié', chef: 'Chef', interimaire: 'Intérim', prestataire: 'Prestataire' }
const ICONE: Record<string, string> = { ouvrier: '👷', chef: '👑', interimaire: '🔄', prestataire: '🛠️' }

export default function Equipe() {
  const { confirmer, saisir } = useDialogues()
  const { entreprise, estProprio } = useSession()
  const [membres, setMembres] = useState<Membre[]>([])
  const [equipes, setEquipes] = useState<EquipeT[]>([])
  const [abo, setAbo] = useState<Abonnement | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [f, setF] = useState({ prenom: '', nom: '', poste: '', telephone: '', email: '', fonction: 'ouvrier', equipe_id: '' })
  const [invits, setInvits] = useState<{ code: string; membre_id: string; telephone: string | null; email: string | null }[]>([])
  const [code, setCode] = useState(''); const [msg, setMsg] = useState('')
  const [formulaire, setFormulaire] = useState(false); const [sel, setSel] = useState<string | null>(null); const [ajoutPour, setAjoutPour] = useState<string | null>(null)

  async function charger() {
    setMembres(((await supabase.from('membres').select('*').order('created_at')).data ?? []) as Membre[])
    setEquipes(((await supabase.from('equipes').select('*').order('created_at')).data ?? []) as EquipeT[])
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
  const retires = membres.filter(m => m.role === 'salarie' && !m.actif)
  const patron = membres.find(m => m.role === 'patron')
  const sansEquipe = salaries.filter(m => !m.equipe_id || !equipes.some(e => e.id === m.equipe_id))
  const deEquipe = (id: string) => salaries.filter(m => m.equipe_id === id).sort((a, b) => Number(b.fonction === 'chef') - Number(a.fonction === 'chef'))
  const ini = (m: Membre) => ((m.prenom[0] ?? '') + (m.nom[0] ?? '')).toUpperCase()
  const fiche = membres.find(m => m.id === sel) ?? null
  // Les changements de la fiche restent en brouillon : rien n'est enregistré avant « Valider »
  const [bro, setBro] = useState<{ fonction: string; equipe_id: string | null; sortie: boolean }>({ fonction: 'ouvrier', equipe_id: null, sortie: false })
  useEffect(() => { const m = membres.find(x => x.id === sel); if (m) setBro({ fonction: m.fonction ?? 'ouvrier', equipe_id: m.equipe_id ?? null, sortie: false }) }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps
  const modifie = !!fiche && (bro.fonction !== (fiche.fonction ?? 'ouvrier') || (bro.equipe_id ?? null) !== (fiche.equipe_id ?? null) || bro.sortie)
  async function validerFiche() {
    if (!fiche) return
    if (!modifie) { setSel(null); return }
    const patch: Partial<Membre> = {}
    if (bro.fonction !== (fiche.fonction ?? 'ouvrier')) patch.fonction = bro.fonction as Membre['fonction']
    if ((bro.equipe_id ?? null) !== (fiche.equipe_id ?? null)) patch.equipe_id = bro.equipe_id
    if (bro.fonction !== (fiche.fonction ?? 'ouvrier') || patch.equipe_id !== undefined) patch.chef_id = null
    if (bro.sortie) { patch.actif = false; patch.equipe_id = null }
    const { error } = await supabase.from('membres').update(patch).eq('id', fiche.id)
    setMsg(error ? error.message : ''); setSel(null); charger()
  }

  async function changer(id: string, patch: Partial<Membre>) { await supabase.from('membres').update(patch).eq('id', id); charger() }
  async function nouvelleEquipe() {
    const nums = equipes.map(e => Number((e.nom.match(/(\d+)\s*$/) ?? [])[1] ?? 0))
    const nom = `Équipe ${Math.max(0, ...nums, equipes.length) + 1}`
    const { error } = await supabase.from('equipes').insert({ entreprise_id: entreprise!.id, nom })
    setMsg(error ? error.message : ''); charger()
  }
  async function renommer(e: EquipeT) {
    const nom = (await saisir('Nom de l’équipe', e.nom))?.trim()
    if (nom) { await supabase.from('equipes').update({ nom }).eq('id', e.id); charger() }
  }
  async function supprimerEquipe(e: EquipeT) {
    if (!await confirmer({ titre: `Supprimer « ${e.nom} » ?`, texte: 'Les salariés ne sont pas supprimés : ils passent en attente d’équipe.', bouton: 'Supprimer', danger: true })) return
    await supabase.from('membres').update({ equipe_id: null }).eq('equipe_id', e.id)
    await supabase.from('equipes').delete().eq('id', e.id); charger()
  }
  async function desactiver(m: Membre) {
    await supabase.from('membres').update({ actif: false, equipe_id: null }).eq('id', m.id); setSel(null); charger()
  }
  async function reactiver(m: Membre) {
    const { error } = await supabase.from('membres').update({ actif: true }).eq('id', m.id)
    setMsg(error ? error.message : ''); charger()
  }
  async function supprimer(m: Membre) {
    if (!await confirmer({ titre: `Supprimer définitivement ${m.prenom} ${m.nom} ?`, texte: 'Ses heures, absences, signalements et affectations aux chantiers seront effacés.', attention: 'Irréversible. Pour garder l’historique, choisis plutôt « Quitte l’entreprise ».', bouton: 'Supprimer', danger: true, double: true })) return
    const { error } = await supabase.from('membres').delete().eq('id', m.id)
    setMsg(error ? error.message : `${m.prenom} ${m.nom} a été supprimé.`); setSel(null); charger()
  }

  async function inviter(e: FormEvent) {
    e.preventDefault(); setMsg(''); setCode('')
    const { data, error } = await supabase.rpc('inviter_salarie', {
      p_entreprise: entreprise!.id, p_prenom: f.prenom, p_nom: f.nom, p_poste: f.poste })
    if (error) return setMsg(error.message)
    const tel = f.telephone.trim(), mail = f.email.trim()
    if (tel || mail) await supabase.from('invitations').update({ telephone: tel || null, email: mail || null }).eq('code', data as string)
    if (f.fonction !== 'ouvrier' || f.equipe_id) {
      const { data: inv } = await supabase.from('invitations').select('membre_id').eq('code', data as string).maybeSingle()
      if (inv) await supabase.from('membres').update({ fonction: f.fonction, equipe_id: f.equipe_id || null }).eq('id', (inv as { membre_id: string }).membre_id)
    }
    if (mail) {
      const { error: errMail } = await supabase.functions.invoke('envoyer-invitation', { body: { code: data } })
      setMsg(errMail ? 'Le mail n’a pas pu partir. Envoie le lien par SMS ou WhatsApp.' : `✉️ Invitation envoyée à ${mail}.`)
    }
    setCode(data as string); setCoord({ telephone: tel, email: mail }); setF({ prenom: '', nom: '', poste: '', telephone: '', email: '', fonction: 'ouvrier', equipe_id: '' }); charger()
  }

  const avatar = (m: Membre) => {
    const attente = !m.user_id
    return <button key={m.id} className={'eq-av ' + (m.fonction ?? 'ouvrier') + (attente ? ' attente' : '') + (sel === m.id ? ' choisi' : '')} title={`${m.prenom} ${m.nom}`} onClick={() => { setSel(m.id); setAjoutPour(null) }}>
      {ini(m)}{m.fonction === 'chef' && <i className="couronne">👑</i>}{m.fonction === 'interimaire' && <i className="couronne">🔄</i>}{m.fonction === 'prestataire' && <i className="couronne">🛠️</i>}
      <span className="eq-prenom">{m.prenom}</span></button>
  }

  return <>
    <div className="entete-page"><h1>Équipe</h1>
      {plan && <span className="eq-jauge" title={`Formule ${plan.nom}${abo?.statut === 'essai' ? ' · essai gratuit' : ''}`}>👤 {salaries.length} / {plan.max_salaries}</span>}</div>
    <div className="eq-boutons">
      <button className="primaire" onClick={() => setFormulaire(!formulaire)}>{formulaire ? '✕ Fermer' : '＋ Salarié'}</button>
      <button onClick={nouvelleEquipe}>＋ Équipe</button>
    </div>
    {formulaire && <form className="grille eq-form" onSubmit={inviter}>
      <input required placeholder="Prénom" value={f.prenom} onChange={e => setF({ ...f, prenom: e.target.value })} />
      <input required placeholder="Nom" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <input placeholder="Métier" value={f.poste} onChange={e => setF({ ...f, poste: e.target.value })} />
      <div className="pleine segments quatre" role="group" aria-label="Rôle">
        {(['ouvrier', 'chef', 'interimaire', 'prestataire'] as const).map(k => <button type="button" key={k} className={f.fonction === k ? 'actif' : ''} onClick={() => setF({ ...f, fonction: k })}><span>{ICONE[k]}</span>{LIBELLE[k]}</button>)}</div>
      {equipes.length > 0 && <select className="pleine" value={f.equipe_id} onChange={e => setF({ ...f, equipe_id: e.target.value })}>
        <option value="">Équipe : aucune pour l’instant</option>{equipes.map(e => <option key={e.id} value={e.id}>{e.nom}</option>)}</select>}
      <input type="tel" placeholder="📱 Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input type="email" placeholder="✉️ E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <button className="primaire pleine">Envoyer l’invitation</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {code && <div className="eq-pret"><b>✅ Invitation prête</b>
      <div className="eq-envoi"><button className="primaire" onClick={() => copier(code)}>{copie ? 'Copié ✓' : '📋 Copier le message'}</button>{liens(code, coord.telephone, coord.email)}</div></div>}

    {patron && <div className="eq-patron"><span className="eq-av patron">{ini(patron)}</span><div><b>{patron.prenom} {patron.nom}</b><span className="sous">Patron</span></div></div>}

    <div className="eq-grille">
      {equipes.map(e => {
        const mb = deEquipe(e.id)
        return <section className="eq-equipe" key={e.id}>
          <header><IconeEquipe n={Math.max(1, mb.length)} /><b>{e.nom}</b><span className="sous">{mb.length}</span>
            <button className="eq-mini" aria-label="Renommer" onClick={() => renommer(e)}>✏️</button>
            <button className="eq-mini" aria-label="Supprimer l’équipe" style={{ color: '#f87171' }} onClick={() => supprimerEquipe(e)}>🗑</button></header>
          <div className="eq-avatars">{mb.map(avatar)}
            <button className="eq-av plus" aria-label={`Ajouter à ${e.nom}`} onClick={() => { setAjoutPour(ajoutPour === e.id ? null : e.id); setSel(null) }}>＋</button></div>
          {ajoutPour === e.id && <div className="eq-ajout">{sansEquipe.length === 0 ? <span className="sous">Tout le monde est déjà dans une équipe.</span>
            : sansEquipe.map(m => <button key={m.id} className="puce" onClick={async () => { await changer(m.id, { equipe_id: e.id, chef_id: null }) }}>＋ {m.prenom} {m.nom[0]}.</button>)}</div>}
        </section>
      })}
      {sansEquipe.length > 0 && <section className="eq-equipe libre">
        <header><IconeEquipe n={sansEquipe.length} /><b>En attente d’équipe</b><span className="sous">{sansEquipe.length}</span></header>
        <div className="eq-avatars">{sansEquipe.map(avatar)}</div></section>}
    </div>
    {estProprio && <Assistants />}
    {equipes.length === 0 && salaries.length === 0 && <div className="acc-vide"><div>👷</div><b>Invite ton premier salarié</b><p className="sous">Puis range-les en équipes pour les affecter plus vite aux chantiers.</p></div>}
    {retires.length > 0 && <details className="eq-retires"><summary>Anciens salariés ({retires.length})</summary>
      <div className="eq-avatars">{retires.map(m => <button key={m.id} className="eq-av retire" onClick={() => setSel(m.id)}>{ini(m)}<span className="eq-prenom">{m.prenom}</span></button>)}</div></details>}

    {fiche && <>
      <div className="voile bas" onClick={() => setSel(null)} />
      <div className="eq-fiche" role="dialog" aria-label={`${fiche.prenom} ${fiche.nom}`}>
        <button className="fermer-fiche" aria-label="Fermer" onClick={() => setSel(null)}>✕</button>
        <div className="eq-haut"><span className={'eq-av gros ' + (fiche.fonction ?? 'ouvrier')}>{ini(fiche)}</span>
          <div className="eq-id"><b>{fiche.prenom} {fiche.nom}</b><span className="sous">{[fiche.poste, fiche.user_id ? fiche.email : null].filter(Boolean).join(' · ') || ' '}</span></div></div>
        <div className={'eq-etat ' + (!fiche.actif ? 'off' : fiche.user_id ? 'ok' : 'att')}>{!fiche.actif ? '⏸ Retiré' : fiche.user_id ? '✅ Sur l’appli' : '⏳ Invité, pas encore inscrit'}</div>
        {fiche.actif && <>
          <div className="segments quatre" role="group" aria-label="Rôle">
            {(['ouvrier', 'chef', 'interimaire', 'prestataire'] as const).map(k => <button key={k} className={bro.fonction === k ? 'actif' : ''} onClick={() => setBro({ ...bro, fonction: k })}><span>{ICONE[k]}</span>{LIBELLE[k]}</button>)}</div>
          <div className="eq-choix"><button className={'puce' + (!bro.equipe_id ? ' on' : '')} onClick={() => setBro({ ...bro, equipe_id: null })}>Aucune</button>
            {equipes.map(e => <button key={e.id} className={'puce' + (bro.equipe_id === e.id ? ' on' : '')} onClick={() => setBro({ ...bro, equipe_id: e.id })}>{e.nom}</button>)}</div>
          {bro.fonction === 'prestataire' && <div className="sous">🛠️ Auto-entrepreneur / prestataire extérieur</div>}
          {!fiche.user_id && (() => { const i = invits.find(x => x.membre_id === fiche.id); return i ? <div className="eq-envoi">{liens(i.code, i.telephone, i.email)}</div> : null })()}
        </>}
        {fiche.actif ? <>
          <div className="eq-actions">
            {bro.equipe_id && <button onClick={() => setBro({ ...bro, equipe_id: null })}>↩ Retirer de l’équipe</button>}
            <button className={bro.sortie ? 'actif-sortie' : ''} onClick={() => setBro({ ...bro, sortie: !bro.sortie })}>{bro.sortie ? '⏸ Quittera l’entreprise ✕' : '⏸ Quitte l’entreprise'}</button></div>
          <div className="eq-valider">
            <button className="primaire" onClick={validerFiche}>✔ Valider{modifie ? '' : ' (rien à changer)'}</button>
            <button onClick={() => setSel(null)}>Annuler</button></div>
        </> : <div className="eq-actions"><button className="primaire" onClick={() => { reactiver(fiche); setSel(null) }}>▶ Réactiver</button></div>}
        <button className="danger eq-suppr" onClick={() => supprimer(fiche)}>🗑 Supprimer définitivement</button>
      </div>
    </>}
  </>
}
