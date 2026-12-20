import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr, euros, totaux } from '../lib/format'
import type { Client, Document, Ligne } from '../lib/types'

const vide: Ligne = { designation: '', quantite: 1, unite: 'u', prix_unitaire_cents: 0, tva_taux: 10 }

export default function Devis() {
  const { entreprise } = useSession()
  const [docs, setDocs] = useState<Document[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [type, setType] = useState<'devis' | 'facture'>('devis')
  const [client, setClient] = useState(''); const [objet, setObjet] = useState('')
  const [lignes, setLignes] = useState<Ligne[]>([{ ...vide }])
  const [msg, setMsg] = useState('')

  async function charger() {
    setDocs(((await supabase.from('documents').select('*, clients(nom)').order('created_at', { ascending: false })).data ?? []) as Document[])
    setClients(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  }
  useEffect(() => { charger() }, [])

  const t = totaux(lignes)
  const maj = (i: number, p: Partial<Ligne>) => setLignes(lignes.map((l, k) => k === i ? { ...l, ...p } : l))

  async function enregistrer() {
    setMsg('')
    const annee = new Date().getFullYear()
    const n = docs.filter(d => d.type === type && d.numero.startsWith(String(annee))).length + 1
    const numero = `${annee}-${String(n).padStart(4, '0')}`
    const { data, error } = await supabase.from('documents').insert({
      entreprise_id: entreprise!.id, type, numero, client_id: client || null, objet: objet || null }).select('id').single()
    if (error) return setMsg(error.message)
    const { error: e2 } = await supabase.from('document_lignes').insert(
      lignes.filter(l => l.designation).map((l, i) => ({ ...l, document_id: data.id, ordre: i })))
    if (e2) return setMsg(e2.message)
    setLignes([{ ...vide }]); setObjet(''); charger()
  }
  async function statut(id: string, s: string) { await supabase.from('documents').update({ statut: s }).eq('id', id); charger() }

  return <>
    <h1>Devis & factures</h1>
    <div className="bloc">
      <div className="grille">
        <select value={type} onChange={e => setType(e.target.value as 'devis' | 'facture')}><option value="devis">Devis</option><option value="facture">Facture</option></select>
        <select value={client} onChange={e => setClient(e.target.value)}><option value="">Client…</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <input placeholder="Objet" value={objet} onChange={e => setObjet(e.target.value)} />
      </div>
      {lignes.map((l, i) => <div className="grille lignes" key={i}>
        <input placeholder="Désignation" value={l.designation} onChange={e => maj(i, { designation: e.target.value })} />
        <input type="number" step="0.01" value={l.quantite} onChange={e => maj(i, { quantite: Number(e.target.value) })} />
        <input value={l.unite} onChange={e => maj(i, { unite: e.target.value })} />
        <input type="number" step="0.01" placeholder="Prix HT" value={l.prix_unitaire_cents / 100 || ''} onChange={e => maj(i, { prix_unitaire_cents: Math.round(Number(e.target.value) * 100) })} />
        <select value={l.tva_taux} onChange={e => maj(i, { tva_taux: Number(e.target.value) })}>
          <option value={20}>TVA 20 %</option><option value={10}>TVA 10 %</option><option value={5.5}>TVA 5,5 %</option><option value={0}>TVA 0 %</option></select>
      </div>)}
      <button onClick={() => setLignes([...lignes, { ...vide }])}>+ Ligne</button>
      <p>Total HT <b>{euros(t.ht)}</b> · TVA <b>{euros(t.tva)}</b> · TTC <b>{euros(t.ttc)}</b></p>
      {msg && <p className="alerte">{msg}</p>}
      <button className="primaire" onClick={enregistrer}>Enregistrer le {type}</button>
    </div>
    {docs.map(d => <div className="ligne" key={d.id}>
      <div><b>{d.type === 'devis' ? 'Devis' : d.type === 'facture' ? 'Facture' : 'Avoir'} {d.numero}</b>
        <div className="sous">{[d.clients?.nom, d.objet, dateFr(d.date_emission)].filter(Boolean).join(' · ')}</div></div>
      <select value={d.statut} onChange={e => statut(d.id, e.target.value)}>
        {['brouillon', 'envoye', 'accepte', 'refuse', 'paye', 'annule'].map(s => <option key={s}>{s}</option>)}</select>
    </div>)}
  </>
}
