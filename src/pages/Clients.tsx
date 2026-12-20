import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Client } from '../lib/types'

export default function Clients() {
  const { entreprise } = useSession()
  const [liste, setListe] = useState<Client[]>([])
  const [f, setF] = useState({ nom: '', type: 'particulier', email: '', telephone: '', ville: '' })
  const [msg, setMsg] = useState('')
  const charger = async () => setListe(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('clients').insert({ ...f, entreprise_id: entreprise!.id })
    if (error) setMsg(error.message); else { setF({ nom: '', type: 'particulier', email: '', telephone: '', ville: '' }); setMsg(''); charger() }
  }
  async function supprimer(id: string) {
    if (confirm('Supprimer ce client ?')) { await supabase.from('clients').delete().eq('id', id); charger() }
  }

  return <>
    <h1>Clients</h1>
    <form className="grille" onSubmit={ajouter}>
      <input required placeholder="Nom / raison sociale" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>
        <option value="particulier">Particulier</option><option value="professionnel">Professionnel</option>
      </select>
      <input placeholder="E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <input placeholder="Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      <button className="primaire">Ajouter</button>
    </form>
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(c => <div className="ligne" key={c.id}>
      <div><b>{c.nom}</b> <span className="pastille">{c.type}</span>
        <div className="sous">{[c.email, c.telephone, c.ville].filter(Boolean).join(' · ')}</div></div>
      <button onClick={() => supprimer(c.id)}>Supprimer</button>
    </div>)}
  </>
}
