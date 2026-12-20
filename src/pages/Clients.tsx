import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Client } from '../lib/types'
import { useDialogues } from '../lib/dialogues'


const VIDE = { nom: '', type: 'particulier', email: '', telephone: '', adresse: '', code_postal: '', ville: '', siren: '', tva_numero: '' }
const chiffres = (s: string) => s.replace(/\D/g, '')

export default function Clients() {
  const { confirmer } = useDialogues()
  const { entreprise } = useSession()
  const [liste, setListe] = useState<Client[]>([])
  const [f, setF] = useState(VIDE)
  const [msg, setMsg] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const [modif, setModif] = useState<string | null>(null)
  const fermer = () => { setOuvert(false); setModif(null); setF(VIDE); setMsg('') }
  function modifier(c: Client) {
    const x = c as Client & Record<string, string | null>
    setF({ nom: c.nom, type: c.type, email: x.email ?? '', telephone: x.telephone ?? '', adresse: x.adresse ?? '', code_postal: x.code_postal ?? '', ville: x.ville ?? '', siren: x.siret ?? x.siren ?? '', tva_numero: x.tva_numero ?? '' })
    setModif(c.id); setOuvert(true); setMsg(''); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const charger = async () => setListe(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const num = chiffres(f.siren)
    if (f.type === 'professionnel' && num && num.length !== 9 && num.length !== 14) return setMsg('Le SIREN a 9 chiffres (ou 14 chiffres pour un SIRET).')
    const { siren: _s, ...reste } = f
    const valeurs = { ...reste, siren: num ? num.slice(0, 9) : null, siret: num.length === 14 ? num : null,
      tva_numero: f.tva_numero.replace(/\s+/g, '').toUpperCase() || null, adresse: f.adresse || null, code_postal: f.code_postal || null, ville: f.ville || null }
    const { error } = modif ? await supabase.from('clients').update(valeurs).eq('id', modif) : await supabase.from('clients').insert({ ...valeurs, entreprise_id: entreprise!.id })
    if (error) setMsg(error.message); else { fermer(); charger() }
  }
  async function supprimer(id: string) {
    if (await confirmer({ titre: 'Supprimer ce client ?', bouton: 'Supprimer', danger: true, double: true })) { await supabase.from('clients').delete().eq('id', id); charger() }
  }
  const pro = f.type === 'professionnel'

  return <>
    <h1>Clients</h1>
    <p className="sous">Pour la facture électronique, un client professionnel doit avoir une adresse complète et son SIREN (9 chiffres).</p>
    {!ouvert && <button className="primaire pleine-largeur" onClick={() => setOuvert(true)}>＋ Ajouter un nouveau client</button>}
    {ouvert && <form className="grille carte-form" onSubmit={ajouter}>
      <b className="pleine">{modif ? 'Modifier le client' : 'Nouveau client'}</b>
      <div className="pleine segments deux" role="group" aria-label="Type de client">
        <button type="button" className={f.type === 'particulier' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'particulier' })}><span>🏠</span>Particulier</button>
        <button type="button" className={f.type === 'professionnel' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'professionnel' })}><span>🏢</span>Professionnel</button></div>
      <input required autoFocus placeholder="Nom / raison sociale" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <input type="email" placeholder="E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <input type="tel" placeholder="Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input placeholder="Adresse de facturation" value={f.adresse} onChange={e => setF({ ...f, adresse: e.target.value })} />
      <input placeholder="Code postal" value={f.code_postal} onChange={e => setF({ ...f, code_postal: e.target.value })} />
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      {pro && <input placeholder="SIREN (9 chiffres) ou SIRET" value={f.siren} onChange={e => setF({ ...f, siren: e.target.value })} />}
      {pro && <input placeholder="N° de TVA (facultatif)" value={f.tva_numero} onChange={e => setF({ ...f, tva_numero: e.target.value })} />}
      {msg && <p className="alerte pleine">{msg}</p>}
      <div className="eq-valider pleine"><button className="primaire">{modif ? '✔ Enregistrer' : '✔ Ajouter ce client'}</button><button type="button" onClick={fermer}>✕ Annuler</button></div>
    </form>}
    {liste.map(c => <div className="ligne" key={c.id}>
      <div><b>{c.nom}</b> <span className="pastille">{c.type}</span>
        {c.type === 'professionnel' && !c.siren && !c.siret && <span className="badge"> SIREN manquant</span>}
        {(!c.adresse || !c.code_postal || !c.ville) && <span className="badge"> adresse incomplète</span>}
        <div className="sous">{[c.email, c.telephone, [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '), c.siren ? `SIREN ${c.siren}` : null].filter(Boolean).join(' · ')}</div></div>
      <div className="actions actions-col"><button onClick={() => modifier(c)}>✏️ Modifier</button><button className="danger" onClick={() => supprimer(c.id)}>🗑 Supprimer</button></div>
    </div>)}
  </>
}
