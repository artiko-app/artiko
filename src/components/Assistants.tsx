import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { useDialogues } from '../lib/dialogues'
import type { Droit, Membre } from '../lib/types'

export const DROITS: [Droit, string, string, string][] = [
  ['chantiers', '🏗️', 'Chantiers', 'Créer, modifier, affecter les salariés'],
  ['devis', '🧾', 'Devis, factures, clients', 'Préparer et émettre'],
  ['equipe', '👥', 'Équipe', 'Inviter et ranger les salariés'],
  ['heures', '⏱️', 'Heures', 'Voir et valider les heures'],
  ['absences', '🌴', 'Absences et congés', 'Accepter ou refuser'],
  ['materiel', '🧰', 'Matériel manquant', 'Voir et traiter les demandes'],
  ['comptabilite', '📊', 'Comptabilité', 'Exports pour le comptable'],
]
const PRESETS: [string, Droit[]][] = [
  ['Secrétaire', ['devis', 'heures', 'absences', 'materiel', 'comptabilite']],
  ['Conducteur de travaux', ['chantiers', 'equipe', 'heures', 'absences', 'materiel']],
]

function ChoixDroits({ valeur, onChange }: { valeur: Droit[]; onChange: (d: Droit[]) => void }) {
  const bascule = (d: Droit) => onChange(valeur.includes(d) ? valeur.filter(x => x !== d) : [...valeur, d])
  return <div className="droits">
    <div className="droits-modeles">{PRESETS.map(([nom, d]) => <button type="button" key={nom} className="puce" onClick={() => onChange(d)}>{nom}</button>)}
      <button type="button" className="puce" onClick={() => onChange(valeur.length === DROITS.length ? [] : DROITS.map(x => x[0]))}>{valeur.length === DROITS.length ? 'Tout décocher' : 'Tout cocher'}</button></div>
    {DROITS.map(([k, ico, nom, desc]) => <button type="button" key={k} className={'droit' + (valeur.includes(k) ? ' on' : '')} onClick={() => bascule(k)} aria-pressed={valeur.includes(k)}>
      <span className="ico">{ico}</span><span className="txt"><b>{nom}</b><i>{desc}</i></span><span className="coche">{valeur.includes(k) ? '✔' : ''}</span></button>)}
  </div>
}

export default function Assistants() {
  const { entreprise } = useSession()
  const { confirmer } = useDialogues()
  const [liste, setListe] = useState<Membre[]>([])
  const [invits, setInvits] = useState<{ code: string; membre_id: string; telephone: string | null; email: string | null }[]>([])
  const [formulaire, setFormulaire] = useState(false)
  const [f, setF] = useState({ prenom: '', nom: '', poste: 'Secrétaire', telephone: '', email: '' })
  const [droits, setDroits] = useState<Droit[]>(PRESETS[0][1])
  const [msg, setMsg] = useState(''); const [code, setCode] = useState(''); const [coord, setCoord] = useState({ telephone: '', email: '' }); const [copie, setCopie] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [bro, setBro] = useState<{ droits: Droit[]; sortie: boolean }>({ droits: [], sortie: false })

  async function charger() {
    setListe(((await supabase.from('membres').select('*').eq('role', 'assistant').order('created_at')).data ?? []) as Membre[])
    setInvits(((await supabase.from('invitations').select('code, membre_id, telephone, email').eq('utilisee', false)).data ?? []) as typeof invits)
  }
  useEffect(() => { charger() }, [])
  const fiche = liste.find(m => m.id === sel) ?? null
  useEffect(() => { const m = liste.find(x => x.id === sel); if (m) setBro({ droits: m.droits ?? [], sortie: false }) }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps
  const modifie = !!fiche && (bro.sortie || [...bro.droits].sort().join() !== [...(fiche.droits ?? [])].sort().join())

  const lien = window.location.origin
  const message = (c: string) => `Bonjour, ${entreprise?.nom ?? 'ton patron'} t'ouvre un accès à Artiko pour l'aider à gérer l'entreprise.\n\n1) Ouvre ce lien et crée ton compte : ${lien}/rejoindre?code=${c}\n(Code d'invitation si besoin : ${c})\n2) Ensuite tu retrouves Artiko sur ${lien} (ordinateur ou téléphone).`
  const international = (t: string) => { const n = t.replace(/[^\d+]/g, ''); return n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.startsWith('0') ? '33' + n.slice(1) : n }
  const liens = (c: string, tel?: string | null, mail?: string | null) => <>
    {tel && <><a href={`sms:${tel.replace(/\s+/g, '')}?&body=${encodeURIComponent(message(c))}`}><button>SMS</button></a>{' '}<a href={`https://wa.me/${international(tel)}?text=${encodeURIComponent(message(c))}`} target="_blank" rel="noreferrer"><button>WhatsApp</button></a>{' '}</>}
    {mail && <a href={`mailto:${mail}?subject=${encodeURIComponent('Ton accès Artiko')}&body=${encodeURIComponent(message(c))}`}><button>E-mail</button></a>}
    {!tel && !mail && <span className="sous">Pas de téléphone ni d'e-mail.</span>}</>
  async function copier(c: string) { try { await navigator.clipboard.writeText(message(c)); setCopie(true); setTimeout(() => setCopie(false), 3000) } catch { setMsg('Copie impossible : sélectionne le texte et copie-le à la main.') } }

  async function inviter(e: FormEvent) {
    e.preventDefault(); setMsg(''); setCode('')
    const { data, error } = await supabase.rpc('inviter_assistant', { p_entreprise: entreprise!.id, p_prenom: f.prenom, p_nom: f.nom, p_poste: f.poste, p_droits: droits })
    if (error) return setMsg(error.message)
    const tel = f.telephone.trim(), mail = f.email.trim()
    if (tel || mail) await supabase.from('invitations').update({ telephone: tel || null, email: mail || null }).eq('code', data as string)
    if (mail) {
      const { error: errMail } = await supabase.functions.invoke('envoyer-invitation', { body: { code: data } })
      setMsg(errMail ? 'Le mail n’a pas pu partir. Envoie le lien par SMS ou WhatsApp.' : `✉️ Invitation envoyée à ${mail}.`)
    }
    setCode(data as string); setCoord({ telephone: tel, email: mail }); setF({ prenom: '', nom: '', poste: 'Secrétaire', telephone: '', email: '' }); setFormulaire(false); charger()
  }
  async function validerFiche() {
    if (!fiche) return
    if (!modifie) { setSel(null); return }
    const patch: Partial<Membre> = bro.sortie ? { actif: false } : { droits: bro.droits }
    const { error } = await supabase.from('membres').update(patch).eq('id', fiche.id)
    setMsg(error ? error.message : ''); setSel(null); charger()
  }
  async function reactiver(m: Membre) { await supabase.from('membres').update({ actif: true }).eq('id', m.id); setSel(null); charger() }
  async function supprimer(m: Membre) {
    if (!await confirmer({ titre: `Supprimer définitivement ${m.prenom} ${m.nom} ?`, texte: 'Son accès est supprimé.', attention: 'Irréversible. Pour garder la fiche, choisis plutôt « Retirer l’accès ».', bouton: 'Supprimer', danger: true, double: true })) return
    const { error } = await supabase.from('membres').delete().eq('id', m.id)
    setMsg(error ? error.message : `${m.prenom} ${m.nom} a été supprimé.`); setSel(null); charger()
  }
  const ini = (m: Membre) => ((m.prenom[0] ?? '') + (m.nom[0] ?? '')).toUpperCase()
  const actifs = liste.filter(m => m.actif), retires = liste.filter(m => !m.actif)
  const resume = (m: Membre) => (m.droits ?? []).length === 0 ? 'Aucun droit' : (m.droits ?? []).length === DROITS.length ? 'Tous les droits' : (m.droits ?? []).map(d => DROITS.find(x => x[0] === d)?.[1]).join(' ')

  return <section className="eq-equipe assistants">
    <header><span className="ass-ico">🗂️</span><b>Assistants</b><span className="sous">{actifs.length}</span>
      <button className="eq-mini" aria-label="Ajouter un assistant" onClick={() => { setFormulaire(!formulaire); setCode('') }}>{formulaire ? '✕' : '＋'}</button></header>
    <p className="sous ass-aide">Une secrétaire, un conducteur de travaux… Tu choisis ce qu’il peut voir et faire. Seul toi gères l’abonnement et « Mon entreprise ».</p>
    {formulaire && <form className="grille eq-form" onSubmit={inviter}>
      <input required placeholder="Prénom" value={f.prenom} onChange={e => setF({ ...f, prenom: e.target.value })} />
      <input required placeholder="Nom" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <input className="pleine" placeholder="Fonction (secrétaire, conducteur…)" value={f.poste} onChange={e => setF({ ...f, poste: e.target.value })} />
      <div className="pleine"><b className="ass-titre">Ce qu’il peut faire</b><ChoixDroits valeur={droits} onChange={setDroits} /></div>
      <input type="tel" placeholder="📱 Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input type="email" placeholder="✉️ E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <div className="eq-valider pleine"><button className="primaire">✔ Envoyer l’invitation</button><button type="button" onClick={() => setFormulaire(false)}>✕ Annuler</button></div>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {code && <div className="eq-pret"><b>✅ Invitation prête</b>
      <div className="eq-envoi"><button className="primaire" onClick={() => copier(code)}>{copie ? 'Copié ✓' : '📋 Copier le message'}</button>{liens(code, coord.telephone, coord.email)}</div></div>}
    <div className="ass-liste">{actifs.map(m => <button key={m.id} className="ass-ligne" onClick={() => setSel(m.id)}>
      <span className={'eq-av assistant' + (m.user_id ? '' : ' attente')}>{ini(m)}</span>
      <span className="ass-id"><b>{m.prenom} {m.nom}</b><span className="sous">{m.poste || 'Assistant'}{m.user_id ? '' : ' · invité'}</span><span className="ass-droits">{resume(m)}</span></span>
      <span className="ass-fleche">›</span></button>)}</div>
    {actifs.length === 0 && !formulaire && <button className="primaire pleine-largeur" onClick={() => setFormulaire(true)}>＋ Ajouter un assistant</button>}
    {retires.length > 0 && <details className="eq-retires"><summary>Accès retirés ({retires.length})</summary>
      <div className="ass-liste">{retires.map(m => <button key={m.id} className="ass-ligne" onClick={() => setSel(m.id)}><span className="eq-av retire">{ini(m)}</span><span className="ass-id"><b>{m.prenom} {m.nom}</b></span><span className="ass-fleche">›</span></button>)}</div></details>}

    {fiche && <>
      <div className="voile bas" onClick={() => setSel(null)} />
      <div className="eq-fiche" role="dialog" aria-label={`${fiche.prenom} ${fiche.nom}`}>
        <button className="fermer-fiche" aria-label="Fermer sans enregistrer" onClick={() => setSel(null)}>✕</button>
        <div className="eq-haut"><span className="eq-av gros assistant">{ini(fiche)}</span>
          <div className="eq-id"><b>{fiche.prenom} {fiche.nom}</b><span className="sous">{[fiche.poste, fiche.user_id ? fiche.email : null].filter(Boolean).join(' · ') || ' '}</span></div></div>
        <div className={'eq-etat ' + (!fiche.actif ? 'off' : fiche.user_id ? 'ok' : 'att')}>{!fiche.actif ? '⏸ Accès retiré' : fiche.user_id ? '✅ Compte créé' : '⏳ Invité, pas encore inscrit'}</div>
        {fiche.actif ? <>
          <b className="ass-titre">Ce qu’il peut faire</b>
          <ChoixDroits valeur={bro.droits} onChange={d => setBro({ ...bro, droits: d })} />
          {!fiche.user_id && (() => { const i = invits.find(x => x.membre_id === fiche.id); return i ? <div className="eq-envoi">{liens(i.code, i.telephone, i.email)}</div> : null })()}
          <div className="eq-actions"><button className={bro.sortie ? 'actif-sortie' : ''} onClick={() => setBro({ ...bro, sortie: !bro.sortie })}>{bro.sortie ? '⏸ L’accès sera retiré ✕' : '⏸ Retirer l’accès'}</button></div>
          <div className="eq-valider"><button className="primaire" onClick={validerFiche}>✔ Valider{modifie ? '' : ' (rien à changer)'}</button><button onClick={() => setSel(null)}>Annuler</button></div>
        </> : <div className="eq-actions"><button className="primaire" onClick={() => reactiver(fiche)}>▶ Rendre l’accès</button></div>}
        <button className="danger eq-suppr" onClick={() => supprimer(fiche)}>🗑 Supprimer définitivement</button>
      </div>
    </>}
  </section>
}
