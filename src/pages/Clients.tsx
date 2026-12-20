import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Client } from '../lib/types'

const VIDE = { nom: '', type: 'particulier', email: '', telephone: '', adresse: '', code_postal: '', ville: '', siren: '', tva_numero: '' }
const chiffres = (s: string) => s.replace(/\D/g, '')

export default function Clients() {
  const { entreprise } = useSession()
  const [liste, setListe] = useState<Client[]>([])
  const [f, setF] = useState(VIDE)
  const [msg, setMsg] = useState('')
  const charger = async () => setListe(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const num = chiffres(f.siren)
    if (f.type === 'professionnel' && num && num.length !== 9 && num.length !== 14) return setMsg('Le SIREN a 9 chiffres (ou 14 chiffres pour un SIRET).')
    const { siren: _s, ...reste } = f
    const { error } = await supabase.from('clients').insert({ ...reste, siren: num ? num.slice(0, 9) : null, siret: num.length === 14 ? num : null,
      tva_numero: f.tva_numero.replace(/\s+/g, '').toUpperCase() || null, adresse: f.adresse || null, code_postal: f.code_postal || null, ville: f.ville || null, entreprise_id: entreprise!.id })
    if (error) setMsg(error.message); else { setF(VIDE); setMsg(''); charger() }
  }
  async function supprimer(id: string) {
    if (confirm('Supprimer ce client ?')) { await supabase.from('clients').delete().eq('id', id); charger() }
  }
  const pro = f.type === 'professionnel'

  return <>
    <h1>Clients</h1>
    <p className="sous">Pour la facture électronique, un client professionnel doit avoir une adresse complète et son SIREN (9 chiffres).</p>
    <form className="grille" onSubmit={ajouter}>
      <input required placeholder="Nom / raison sociale" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>
        <option value="particulier">Particulier</option><option value="professionnel">Professionnel</option>
      </select>
      <input placeholder="E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <input placeholder="Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input placeholder="Adresse de facturation" value={f.adresse} onChange={e => setF({ ...f, adresse: e.target.value })} />
      <input placeholder="Code postal" value={f.code_postal} onChange={e => setF({ ...f, code_postal: e.target.value })} />
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      {pro && <input placeholder="SIREN (9 chiffres) ou SIRET" value={f.siren} onChange={e => setF({ ...f, siren: e.target.value })} />}
      {pro && <input placeholder="N° de TVA (facultatif)" value={f.tva_numero} onChange={e => setF({ ...f, tva_numero: e.target.value })} />}
      <button className="primaire">Ajouter</button>
    </form>
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(c => <div className="ligne" key={c.id}>
      <div><b>{c.nom}</b> <span className="pastille">{c.type}</span>
        {c.type === 'professionnel' && !c.siren && !c.siret && <span className="badge"> SIREN manquant</span>}
        {(!c.adresse || !c.code_postal || !c.ville) && <span className="badge"> adresse incomplète</span>}
        <div className="sous">{[c.email, c.telephone, [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '), c.siren ? `SIREN ${c.siren}` : null].filter(Boolean).join(' · ')}</div></div>
      <button onClick={() => supprimer(c.id)}>Supprimer</button>
    </div>)}
  </>
}
