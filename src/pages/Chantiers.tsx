import Photos from '../components/Photos'
import Plans from '../components/Plans'
import Avancement from '../components/Avancement'
import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { STATUTS_CHANTIER, dateFr } from '../lib/format'
import type { Chantier, Client, Membre } from '../lib/types'

export default function Chantiers() {
  const { entreprise, membre } = useSession()
  const [liste, setListe] = useState<Chantier[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [equipe, setEquipe] = useState<Membre[]>([])
  const [affectes, setAffectes] = useState<Record<string, string[]>>({})
  const [f, setF] = useState({ nom: '', client_id: '', ville: '', date_debut: '' })
  const [plansDe, setPlansDe] = useState<string | null>(null)
  const [photosDe, setPhotosDe] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  async function charger() {
    setListe(((await supabase.from('chantiers').select('*, clients(nom)').order('created_at', { ascending: false })).data ?? []) as Chantier[])
    setClients(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
    setEquipe(((await supabase.from('membres').select('*').eq('role', 'salarie').eq('actif', true)).data ?? []) as Membre[])
    const { data } = await supabase.from('chantier_membres').select('chantier_id, membre_id')
    const m: Record<string, string[]> = {}
    ;(data ?? []).forEach(r => { (m[r.chantier_id] ??= []).push(r.membre_id) })
    setAffectes(m)
  }
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('chantiers').insert({
      entreprise_id: entreprise!.id, nom: f.nom, ville: f.ville || null,
      client_id: f.client_id || null, date_debut: f.date_debut || null,
    })
    if (error) setMsg(error.message); else { setF({ nom: '', client_id: '', ville: '', date_debut: '' }); setMsg(''); charger() }
  }
  async function statut(id: string, s: string) { await supabase.from('chantiers').update({ statut: s }).eq('id', id); charger() }
  async function basculer(ch: string, mem: string) {
    if (affectes[ch]?.includes(mem)) await supabase.from('chantier_membres').delete().eq('chantier_id', ch).eq('membre_id', mem)
    else await supabase.from('chantier_membres').insert({ chantier_id: ch, membre_id: mem })
    charger()
  }

  return <>
    <h1>Chantiers</h1>
    <form className="grille" onSubmit={ajouter}>
      <input required placeholder="Nom du chantier" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <select value={f.client_id} onChange={e => setF({ ...f, client_id: e.target.value })}>
        <option value="">Client…</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
      </select>
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      <input type="date" value={f.date_debut} onChange={e => setF({ ...f, date_debut: e.target.value })} />
      <button className="primaire">Créer</button>
    </form>
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(c => <div className="bloc" key={c.id}>
      <div className="ligne sans-bord">
        <div><b>{c.nom}</b><div className="sous">{[c.clients?.nom, c.ville, c.date_debut && 'début ' + dateFr(c.date_debut)].filter(Boolean).join(' · ')}</div></div>
        <select value={c.statut} onChange={e => statut(c.id, e.target.value)}>
          {Object.entries(STATUTS_CHANTIER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <Avancement chantierId={c.id} entrepriseId={entreprise!.id} />
      <div className="sous">Équipe du chantier : clique sur un nom pour l'affecter ou le retirer. Seuls les salariés affectés voient le chantier et ses plans.</div>
      <div className="puces">{equipe.length === 0 && <span className="sous">Ajoutez des salariés dans « Équipe » pour les affecter.</span>}
        {equipe.map(m => <button key={m.id} className={'puce' + (affectes[c.id]?.includes(m.id) ? ' on' : '')} onClick={() => basculer(c.id, m.id)}>
          {m.prenom} {m.nom}</button>)}
      </div>
      <p><button className="lien" onClick={() => setPlansDe(plansDe === c.id ? null : c.id)}>{plansDe === c.id ? 'Masquer les plans' : '📎 Plans et documents'}</button> · <button className="lien" onClick={() => setPhotosDe(photosDe === c.id ? null : c.id)}>{photosDe === c.id ? 'Masquer les photos' : '📷 Photos du chantier'}</button></p>
      {plansDe === c.id && <Plans chantierId={c.id} entrepriseId={entreprise!.id} />}
      {photosDe === c.id && <Photos chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre?.id} ajout />}
    </div>)}
  </>
}
