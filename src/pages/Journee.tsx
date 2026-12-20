import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { duree, iso, lundi, minutesEntre } from '../lib/format'
import Photos from '../components/Photos'
import { envoyerImage } from '../lib/photos'
import type { HeureJour } from '../lib/types'

interface Ch { id: string; nom: string; adresse: string | null; code_postal: string | null; ville: string | null; description: string | null }
interface Doc { id: string; nom: string; chemin: string; chantier_id: string }

const hhmm = () => new Date().toTimeString().slice(0, 5)
const itineraire = (c: Ch) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '))}`

export default function Journee() {
  const { membre, entreprise } = useSession()
  const aujourdhui = iso(new Date())
  const [chantiers, setChantiers] = useState<Ch[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [jour, setJour] = useState<HeureJour | null>(null)
  const [semaine, setSemaine] = useState(0)
  const [pause, setPause] = useState(60)
  const [msg, setMsg] = useState('')
  const [note, setNote] = useState(''); const [noteOk, setNoteOk] = useState(false)

  async function charger() {
    const plan = (await supabase.from('planning').select('chantier_id').eq('membre_id', membre!.id).eq('jour', aujourdhui)).data ?? []
    const ids = plan.map((p: { chantier_id: string }) => p.chantier_id)
    const tous = ((await supabase.from('chantiers').select('id, nom, adresse, code_postal, ville, description')).data ?? []) as Ch[]
    setChantiers(tous.filter(c => ids.includes(c.id)))
    setDocs(((await supabase.from('chantier_documents').select('*')).data ?? []) as Doc[])
    const h = (await supabase.from('heures_jours').select('*').eq('membre_id', membre!.id).gte('jour', iso(lundi())).lte('jour', aujourdhui)).data ?? []
    const j = (h as HeureJour[]).find(x => x.jour === aujourdhui) ?? null
    setJour(j); if (j) setPause(j.pause_minutes)
    setSemaine((h as HeureJour[]).reduce((s, x) => s + x.minutes_travaillees, 0))
  }
  useEffect(() => { charger() }, [])

  async function ecrire(patch: Record<string, unknown>) {
    setMsg('')
    const { error } = await supabase.from('heures_jours').upsert({ entreprise_id: entreprise!.id, membre_id: membre!.id, jour: aujourdhui,
      chantier_id: chantiers[0]?.id ?? null, ...patch }, { onConflict: 'membre_id,jour' })
    if (error) setMsg(error.message); charger()
  }
  const arrivee = () => ecrire({ debut: hhmm(), fin: null, pause_minutes: pause, minutes_travaillees: 0 })
  const depart = () => {
    const d = jour?.debut?.slice(0, 5) ?? hhmm(), f = hhmm()
    return ecrire({ debut: d, fin: f, pause_minutes: pause, minutes_travaillees: Math.max(0, minutesEntre(d, f, pause)) })
  }
  async function ticket(f: File | undefined) {
    if (!f) return; setMsg('')
    try { const chemin = `${entreprise!.id}/tickets/${membre!.id}/${aujourdhui}.jpg`; await envoyerImage(f, chemin)
      await ecrire({ ticket_chemin: chemin, debut: jour?.debut ?? null, fin: jour?.fin ?? null, pause_minutes: jour?.pause_minutes ?? 0, minutes_travaillees: jour?.minutes_travaillees ?? 0, repas: true }) }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Envoi impossible') }
  }
  async function envoyerNote() {
    if (!note.trim()) return
    const { error } = await supabase.from('notifications').insert({ entreprise_id: entreprise!.id, titre: `Note de ${membre!.prenom} ${membre!.nom}`,
      corps: `${chantiers[0] ? chantiers[0].nom + ' : ' : ''}${note.trim()}` })
    if (error) setMsg(error.message); else { setNote(''); setNoteOk(true); setTimeout(() => setNoteOk(false), 4000) }
  }
  async function ouvrir(chemin: string) {
    const { data } = await supabase.storage.from('documents').createSignedUrl(chemin, 300)
    if (data) window.open(data.signedUrl, '_blank')
  }

  const enCours = !!jour?.debut && !jour?.fin
  const termine = !!jour?.debut && !!jour?.fin

  return <>
    <h1>Bonjour {membre!.prenom}</h1>
    <p className="sous">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

    <div className="bloc">
      <h2>Pointage</h2>
      {!jour?.debut && <p className="sous">Pas encore pointé aujourd'hui.</p>}
      {enCours && <p>Arrivé à <b>{jour!.debut!.slice(0, 5)}</b>. Journée en cours.</p>}
      {termine && <p>De <b>{jour!.debut!.slice(0, 5)}</b> à <b>{jour!.fin!.slice(0, 5)}</b> · pause {jour!.pause_minutes} min · <b>{duree(jour!.minutes_travaillees)}</b> travaillées.</p>}
      <label>Pause<select value={pause} onChange={e => setPause(Number(e.target.value))}>
        {[0, 30, 45, 60, 90].map(p => <option key={p} value={p}>{p} min</option>)}</select></label>{' '}
      {!jour?.debut && <button className="primaire" onClick={arrivee}>Je commence</button>}
      {enCours && <button className="primaire" onClick={depart}>Je termine</button>}
      {termine && <button onClick={arrivee}>Recommencer la journée</button>}
      {jour && <label className="coche"><input type="checkbox" checked={jour.repas} onChange={e => ecrire({ repas: e.target.checked, debut: jour.debut, fin: jour.fin, pause_minutes: jour.pause_minutes, minutes_travaillees: jour.minutes_travaillees })} /> Panier repas</label>}
      {jour?.repas && <p><label className="bouton-fichier">{(jour as HeureJour & { ticket_chemin?: string | null }).ticket_chemin ? '🧾 Justificatif envoyé : remplacer' : '🧾 Photo du ticket de repas'}
        <input type="file" accept="image/*" capture="environment" hidden onChange={e => { ticket(e.target.files?.[0]); e.target.value = '' }} /></label></p>}
      {msg && <p className="alerte">{msg}</p>}
      <p className="sous">Cette semaine : <b>{duree(semaine)}</b>. Tu peux corriger tes horaires dans <NavLink to="/heures">Mes heures</NavLink>.</p>
    </div>

    <h2>Chantier du jour</h2>
    {chantiers.length === 0 && <p className="sous">Aucun chantier planifié aujourd'hui. Regarde <NavLink to="/planning">Mon planning</NavLink>.</p>}
    {chantiers.map(c => <div className="bloc" key={c.id}>
      <b>{c.nom}</b>
      <div className="sous">{[c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ')}</div>
      {c.adresse && <p><a href={itineraire(c)} target="_blank" rel="noreferrer">📍 Itinéraire</a></p>}
      {c.description && <p>{c.description}</p>}
      {docs.filter(d => d.chantier_id === c.id).map(d => <button className="lien" key={d.id} onClick={() => ouvrir(d.chemin)}>📎 {d.nom}</button>)}
      <h2>Photos</h2>
      <Photos chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre!.id} ajout />
    </div>)}
    <div className="bloc">
      <h2>Note pour le patron</h2>
      <textarea rows={3} style={{ width: '100%', font: 'inherit', padding: 9, borderRadius: 8, border: '1px solid var(--bord)', background: '#17181c', color: 'var(--texte)' }}
        placeholder="Un souci, un retard, une info sur le chantier…" value={note} onChange={e => setNote(e.target.value)} />
      <p><button className="primaire" disabled={!note.trim()} onClick={envoyerNote}>Envoyer au patron</button> {noteOk && <span className="ok">Envoyé.</span>}</p>
    </div>
    <p><NavLink to="/materiel"><button>Signaler du matériel manquant</button></NavLink> <NavLink to="/absences"><button>Poser un congé / une absence</button></NavLink></p>
  </>
}
