import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr } from '../lib/format'

interface Abs { id: string; membre_id: string; type: 'conge' | 'absence'; debut: string; fin: string; motif: string | null; statut: 'demande' | 'accepte' | 'refuse'; membres?: { prenom: string; nom: string } | null }
const LIB = { demande: 'en attente', accepte: 'accepté', refuse: 'refusé' }
const TYPES = { conge: 'Congé', absence: 'Absence' }

export default function Absences() {
  const { membre, estPatron, entreprise } = useSession()
  const [liste, setListe] = useState<Abs[]>([])
  const [f, setF] = useState({ type: 'conge', debut: '', fin: '', motif: '' }); const [msg, setMsg] = useState('')
  const charger = async () => setListe(((await supabase.from('absences').select('*, membres(prenom, nom)').order('debut', { ascending: false })).data ?? []) as Abs[])
  useEffect(() => { charger() }, [])

  async function demander(e: FormEvent) {
    e.preventDefault(); setMsg('')
    if (f.fin < f.debut) return setMsg('La date de fin est avant la date de début.')
    const { error } = await supabase.from('absences').insert({ entreprise_id: entreprise!.id, membre_id: membre!.id, type: f.type, debut: f.debut, fin: f.fin, motif: f.motif || null })
    if (error) setMsg(error.message); else { setF({ type: 'conge', debut: '', fin: '', motif: '' }); charger() }
  }
  async function decider(id: string, statut: 'accepte' | 'refuse') { await supabase.from('absences').update({ statut }).eq('id', id); charger() }
  async function annuler(id: string) { if (confirm('Annuler cette demande ?')) { await supabase.from('absences').delete().eq('id', id); charger() } }

  const attente = liste.filter(a => a.statut === 'demande').length
  return <>
    <h1>{estPatron ? 'Absences et congés' : 'Mes absences'}</h1>
    {estPatron && attente > 0 && <p className="alerte">{attente} demande{attente > 1 ? 's' : ''} en attente.</p>}
    {!estPatron && <form className="grille" onSubmit={demander}>
      <select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="conge">Demande de congé</option><option value="absence">Absence à signaler</option></select>
      <label>Du<input required type="date" value={f.debut} onChange={e => setF({ ...f, debut: e.target.value, fin: f.fin || e.target.value })} /></label>
      <label>Au<input required type="date" min={f.debut} value={f.fin} onChange={e => setF({ ...f, fin: e.target.value })} /></label>
      <input placeholder="Motif (facultatif)" value={f.motif} onChange={e => setF({ ...f, motif: e.target.value })} />
      <button className="primaire">Envoyer au patron</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {liste.length === 0 && <p className="sous">Aucune demande pour le moment.</p>}
    {liste.map(a => <div className="ligne" key={a.id}>
      <div><b>{estPatron ? `${a.membres?.prenom ?? ''} ${a.membres?.nom ?? ''} · ` : ''}{TYPES[a.type]} du {dateFr(a.debut)} au {dateFr(a.fin)}</b> <span className="statut-abs">{LIB[a.statut]}</span>
        {a.motif && <div className="sous">{a.motif}</div>}</div>
      {estPatron && a.statut === 'demande' && <div className="actions"><button className="primaire" onClick={() => decider(a.id, 'accepte')}>Accepter</button><button onClick={() => decider(a.id, 'refuse')}>Refuser</button></div>}
      {estPatron && a.statut !== 'demande' && <button onClick={() => decider(a.id, a.statut === 'accepte' ? 'refuse' : 'accepte')}>{a.statut === 'accepte' ? 'Passer en refusé' : 'Passer en accepté'}</button>}
      {!estPatron && a.statut === 'demande' && <button onClick={() => annuler(a.id)}>Annuler</button>}
    </div>)}
  </>
}
