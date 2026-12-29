import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr } from '../lib/format'
import { notifier } from '../lib/push'
import { useDialogues } from '../lib/dialogues'
import CalendrierJours, { periodes } from '../components/CalendrierJours'


interface Abs { id: string; membre_id: string; type: 'conge' | 'absence'; moment?: 'jour' | 'matin' | 'apres_midi' | 'heures'; heure_debut?: string | null; heure_fin?: string | null; debut: string; fin: string; motif: string | null; statut: 'demande' | 'accepte' | 'refuse'; membres?: { prenom: string; nom: string } | null }
const LIB = { demande: 'en attente', accepte: 'accepté', refuse: 'refusé' }
const ICO = { demande: '⏳', accepte: '✅', refuse: '❌' }
const TYPES = { conge: 'Congé', absence: 'Absence' }
const MOMENTS = { jour: 'Journée entière', matin: 'Matin', apres_midi: 'Après-midi', heures: 'Quelques heures' } as const
const h = (t?: string | null) => (t ?? '').slice(0, 5).replace(':', 'h')
function quand(a: Abs) {
  if (a.moment === 'matin') return `le ${dateFr(a.debut)}, le matin`
  if (a.moment === 'apres_midi') return `le ${dateFr(a.debut)}, l’après-midi`
  if (a.moment === 'heures') return `le ${dateFr(a.debut)} de ${h(a.heure_debut)} à ${h(a.heure_fin)}`
  return a.debut === a.fin ? `le ${dateFr(a.debut)}` : `du ${dateFr(a.debut)} au ${dateFr(a.fin)}`
}
const VIDE = { type: 'absence', moment: 'jour', debut: '', fin: '', hd: '08:00', hf: '10:00', motif: '', jours: [] as string[] }

export default function Absences() {
  const { confirmer } = useDialogues()
  const { membre, estPatron, entreprise } = useSession()
  const [liste, setListe] = useState<Abs[]>([])
  const [f, setF] = useState<typeof VIDE>(VIDE); const [msg, setMsg] = useState('')
  const charger = async () => setListe(((await supabase.from('absences').select('*, membres(prenom, nom)').order('debut', { ascending: false })).data ?? []) as Abs[])
  useEffect(() => { charger() }, [])

  async function demander(e: FormEvent) {
    e.preventDefault(); setMsg('')
    if (f.moment === 'jour' && f.jours.length === 0) return setMsg('Touche les jours sur le calendrier.')
    if (f.moment !== 'jour' && !f.debut) return setMsg('Choisis la date.')
    if (f.moment === 'heures' && f.hf <= f.hd) return setMsg('L’heure de fin doit être après l’heure de début.')
    const base = { entreprise_id: entreprise!.id, membre_id: membre!.id, type: f.type, moment: f.moment,
      heure_debut: f.moment === 'heures' ? f.hd : null, heure_fin: f.moment === 'heures' ? f.hf : null, motif: f.motif || null }
    // plusieurs jours choisis : une demande par période de jours qui se suivent
    const lignes = f.moment === 'jour' ? periodes(f.jours).map(p => ({ ...base, debut: p.debut, fin: p.fin })) : [{ ...base, debut: f.debut, fin: f.debut }]
    const { data: crees, error } = await supabase.from('absences').insert(lignes).select('id')
    if (error) setMsg(error.message); else { setF(VIDE); charger(); for (const c of (crees ?? []) as { id: string }[]) notifier('absence_demande', { absence_id: c.id }) }
  }
  async function decider(id: string, statut: 'accepte' | 'refuse') { const { error } = await supabase.from('absences').update({ statut }).eq('id', id); charger(); if (!error) notifier('absence_decision', { absence_id: id }) }
  async function annuler(id: string) { if (await confirmer({ titre: 'Annuler cette demande ?', bouton: 'Annuler la demande', danger: true })) { await supabase.from('absences').delete().eq('id', id); charger() } }

  const attente = liste.filter(a => a.statut === 'demande').length
  return <>
    <h1>{estPatron ? 'Absences et congés' : 'Mes absences'}</h1>
    {estPatron && attente > 0 && <p className="alerte">{attente} demande{attente > 1 ? 's' : ''} en attente.</p>}
    {!estPatron && <form className="grille" onSubmit={demander}>
      <div className="pleine segments deux" role="group" aria-label="Type de demande">
        <button type="button" className={f.type === 'conge' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'conge' })}>🌴 Demande de congé</button>
        <button type="button" className={f.type === 'absence' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'absence' })}>⚠️ Absence à signaler</button>
      </div>
      <div className="pleine segments" role="group" aria-label="Quelle partie de la journée">
        {(Object.keys(MOMENTS) as (keyof typeof MOMENTS)[]).map(k => <button type="button" key={k} className={f.moment === k ? 'actif' : ''} onClick={() => setF({ ...f, moment: k })}>{MOMENTS[k]}</button>)}
      </div>
      {f.moment === 'jour'
        ? <><CalendrierJours valeur={f.jours} onChange={jours => setF({ ...f, jours })} />
            <p className="sous pleine">{f.jours.length === 0 ? 'Touche les jours voulus.' : `${f.jours.length} jour${f.jours.length > 1 ? 's' : ''} choisi${f.jours.length > 1 ? 's' : ''} : ${periodes(f.jours).map(p => p.debut === p.fin ? dateFr(p.debut) : `${dateFr(p.debut)} → ${dateFr(p.fin)}`).join(' · ')}`}</p></>
        : <label className="pleine">Le<input required type="date" value={f.debut} onChange={e => setF({ ...f, debut: e.target.value })} /></label>}
      {f.moment === 'heures' && <><label>De<input required type="time" value={f.hd} onChange={e => setF({ ...f, hd: e.target.value })} /></label>
        <label>À<input required type="time" value={f.hf} onChange={e => setF({ ...f, hf: e.target.value })} /></label></>}
      <input className="pleine" placeholder="Motif (facultatif)" value={f.motif} onChange={e => setF({ ...f, motif: e.target.value })} />
      <button className="primaire pleine">Envoyer au patron</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {!estPatron && <h2>Mes demandes</h2>}
    {liste.length === 0 && <p className="sous">Aucune demande pour le moment.</p>}
    {liste.map(a => <div className="ligne" key={a.id}>
      <div><b>{estPatron ? `${a.membres?.prenom ?? ''} ${a.membres?.nom ?? ''} · ` : ''}{TYPES[a.type]} {quand(a)}</b> <span className={'statut-abs ' + a.statut}>{ICO[a.statut]} {LIB[a.statut]}</span>
        {a.motif && <div className="sous">{a.motif}</div>}</div>
      {estPatron && a.statut === 'demande' && <div className="actions"><button className="primaire" onClick={() => decider(a.id, 'accepte')}>Accepter</button><button onClick={() => decider(a.id, 'refuse')}>Refuser</button></div>}
      {estPatron && a.statut !== 'demande' && <button onClick={() => decider(a.id, a.statut === 'accepte' ? 'refuse' : 'accepte')}>{a.statut === 'accepte' ? 'Passer en refusé' : 'Passer en accepté'}</button>}
      {!estPatron && a.statut === 'demande' && <button onClick={() => annuler(a.id)}>Annuler</button>}
    </div>)}
  </>
}
