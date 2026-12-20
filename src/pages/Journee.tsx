import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { iso } from '../lib/format'
import Photos from '../components/Photos'
import Avancement from '../components/Avancement'
import { ouvrirDocument, telechargerDocument } from '../lib/fichiers'

interface Ch { id: string; nom: string; adresse: string | null; code_postal: string | null; ville: string | null; description: string | null }
interface Doc { id: string; nom: string; chemin: string; chantier_id: string }

const itineraire = (c: Ch) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '))}`

/** Accueil du salarié : ses chantiers (ceux que le patron lui a affectés), le chantier du jour en premier. */
export default function Journee() {
  const { membre, entreprise } = useSession()
  const aujourdhui = iso(new Date())
  const [chantiers, setChantiers] = useState<Ch[]>([])
  const [duJour, setDuJour] = useState<string[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [charge, setCharge] = useState(false)
  const [msg, setMsg] = useState('')
  const [collegues, setCollegues] = useState<{ id: string; prenom: string; nom: string; fonction?: string; chef_id?: string | null }[]>([])
  useEffect(() => { supabase.from('membres').select('id, prenom, nom, fonction, chef_id').eq('actif', true).then(({ data }) => setCollegues((data ?? []) as typeof collegues)) }, [])
  const [note, setNote] = useState(''); const [noteOk, setNoteOk] = useState(false)

  async function charger() {
    const plan = (await supabase.from('planning').select('chantier_id').eq('membre_id', membre!.id).eq('jour', aujourdhui)).data ?? []
    setDuJour(plan.map((p: { chantier_id: string }) => p.chantier_id))
    // les règles d'accès ne renvoient que les chantiers où le patron a affecté ce salarié
    setChantiers(((await supabase.from('chantiers').select('id, nom, adresse, code_postal, ville, description')).data ?? []) as Ch[])
    setDocs(((await supabase.from('chantier_documents').select('*')).data ?? []) as Doc[])
    setCharge(true)
  }
  useEffect(() => { charger() }, [])

  async function envoyerNote(chantier?: Ch) {
    if (!note.trim()) return
    const { error } = await supabase.from('notifications').insert({ entreprise_id: entreprise!.id, titre: `Note de ${membre!.prenom} ${membre!.nom}`,
      corps: `${chantier ? chantier.nom + ' : ' : ''}${note.trim()}` })
    if (error) setMsg(error.message); else { setNote(''); setMsg(''); setNoteOk(true); setTimeout(() => setNoteOk(false), 4000) }
  }

  const tries = [...chantiers].sort((a, b) => Number(duJour.includes(b.id)) - Number(duJour.includes(a.id)))
  return <>
    <h1>Bonjour {membre!.prenom}</h1>
    <p className="sous">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

    {membre!.fonction === 'chef' && <div className="bloc equipe-bloc"><b>Mon équipe</b>
      <div className="equipe-puces">{collegues.filter(c => c.chef_id === membre!.id).map(c => <span key={c.id} className="pastille">{c.prenom} {c.nom} · {c.fonction === 'interimaire' ? 'intérimaire' : 'salarié'}</span>)}
        {collegues.filter(c => c.chef_id === membre!.id).length === 0 && <span className="sous">Personne pour l'instant.</span>}</div></div>}
    {membre!.fonction !== 'chef' && membre!.chef_id && (() => { const ch = collegues.find(c => c.id === membre!.chef_id); return ch ? <p className="sous">Ton chef d'équipe : <b>{ch.prenom} {ch.nom}</b></p> : null })()}

    <h2>{tries.length > 1 ? 'Mes chantiers' : 'Mon chantier'}</h2>
    {charge && tries.length === 0 && <div className="bloc"><p>Ton patron ne t'a pas encore affecté à un chantier.</p><p className="sous">Dès qu'il le fait, il apparaît ici avec l'adresse et les plans.</p></div>}
    {tries.map(c => {
      const adr = [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ')
      return <div className="bloc" key={c.id}>
        {duJour.includes(c.id) && <span className="statut-abs accepte">Aujourd'hui</span>}
        <h2 style={{ marginTop: 6 }}>{c.nom}</h2>
        {adr ? <div>📍 {adr}</div> : <div className="sous">Adresse pas encore renseignée.</div>}
        {adr && <p><a href={itineraire(c)} target="_blank" rel="noreferrer"><button className="primaire">Itinéraire</button></a></p>}
        {c.description && <p>{c.description}</p>}
        {docs.filter(d => d.chantier_id === c.id).length > 0 && <><h2>Plans et documents</h2>
          {docs.filter(d => d.chantier_id === c.id).map(d => <div key={d.id}><span className="doc-ligne"><button className="lien" onClick={() => ouvrirDocument(d.chemin)}>📎 {d.nom}</button> <button className="lien" onClick={() => telechargerDocument(d.chemin, d.nom)}>⬇️ Télécharger</button></span></div>)}</>}
        <h2>Où en est le chantier</h2>
        <Avancement chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre!.id} saisie />
        <h2>Photos</h2>
        <Photos chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre!.id} ajout />
      </div>
    })}

    <div className="bloc">
      <h2>Note pour le patron</h2>
      <textarea rows={3} style={{ width: '100%', font: 'inherit', padding: 9, borderRadius: 8, border: '1px solid var(--bord)', background: '#17181c', color: 'var(--texte)' }}
        placeholder="Un souci, un retard, une info sur le chantier…" value={note} onChange={e => setNote(e.target.value)} />
      <p><button className="primaire" disabled={!note.trim()} onClick={() => envoyerNote(tries.find(c => duJour.includes(c.id)) ?? tries[0])}>Envoyer au patron</button> {noteOk && <span className="ok">Envoyé.</span>}</p>
      {msg && <p className="alerte">{msg}</p>}
    </div>
    <p><NavLink to="/materiel"><button>Signaler du matériel manquant</button></NavLink> <NavLink to="/absences"><button>Poser un congé / une absence</button></NavLink></p>
  </>
}
