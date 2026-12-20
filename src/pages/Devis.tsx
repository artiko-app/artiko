import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr, euros } from '../lib/format'
import { calcul, libelleDoc, MENTION_TVA_REDUITE, NATURES } from '../lib/documents'
import DocumentVue from '../components/DocumentVue'
import { chargerEntree } from '../lib/factureDonnees'
import { manques } from '../lib/facturx'
import type { Client, Document, Ligne } from '../lib/types'
import { useDialogues } from '../lib/dialogues'


const vide: Ligne = { designation: '', quantite: 1, unite: 'u', prix_unitaire_cents: 0, tva_taux: 10 }
const STATUTS = ['envoye', 'accepte', 'refuse', 'paye', 'annule']
const LIB_STATUT: Record<string, string> = { envoye: '📤 Envoyé', accepte: '✅ Accepté', refuse: '❌ Refusé', paye: '💶 Payé', annule: '🚫 Annulé', brouillon: 'Brouillon' }

export default function Devis() {
  const { confirmer } = useDialogues()
  const { entreprise } = useSession()
  const [docs, setDocs] = useState<Document[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [ouvert, setOuvert] = useState(false)
  const [voir, setVoir] = useState<Document | null>(null)
  const [type, setType] = useState<'devis' | 'facture'>('devis'); const [nature, setNature] = useState('standard')
  const [client, setClient] = useState(''); const [objet, setObjet] = useState(''); const [prestation, setPrestation] = useState('')
  const [retenue, setRetenue] = useState(0); const [autoliq, setAutoliq] = useState(false); const [tvaReduite, setTvaReduite] = useState(false)
  const [categorie, setCategorie] = useState<'PS' | 'LB' | 'LBPS'>('PS'); const [delai, setDelai] = useState(''); const [lignes, setLignes] = useState<Ligne[]>([{ ...vide }])
  const [msg, setMsg] = useState('')

  async function charger() {
    setDocs(((await supabase.from('documents').select('*, clients(nom)').order('created_at', { ascending: false })).data ?? []) as Document[])
    setClients(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  }
  useEffect(() => { charger() }, [])

  const t = calcul(autoliq ? lignes.map(l => ({ ...l, tva_taux: 0 })) : lignes)
  const maj = (i: number, p: Partial<Ligne>) => setLignes(lignes.map((l, k) => k === i ? { ...l, ...p } : l))

  async function enregistrer() {
    setMsg('')
    if (!client) return setMsg('Choisissez un client.')
    const valides = lignes.filter(l => l.designation)
    if (!valides.length) return setMsg('Ajoutez au moins une ligne.')
    const { data, error } = await supabase.from('documents').insert({
      entreprise_id: entreprise!.id, type, nature: type === 'facture' ? nature : 'standard', client_id: client, objet: objet || null,
      date_prestation: prestation || null, retenue_garantie_pct: retenue, autoliquidation: autoliq,
      mention_tva_reduite: tvaReduite ? MENTION_TVA_REDUITE : null, delai_execution: delai || null, categorie_operation: categorie }).select('id').single()
    if (error) return setMsg(error.message)
    const { error: e2 } = await supabase.from('document_lignes').insert(
      valides.map((l, i) => ({ ...l, tva_taux: autoliq ? 0 : l.tva_taux, document_id: data.id, ordre: i })))
    if (e2) return setMsg(e2.message)
    setLignes([{ ...vide }]); setObjet(''); setOuvert(false); charger()
  }
  async function action(nom: string, args: Record<string, string>) {
    setMsg(''); const { error } = await supabase.rpc(nom, args); if (error) setMsg(error.message); charger()
  }
  async function emettre(d: Document) {
    setMsg('')
    const quoi = d.type === 'devis' ? 'ce devis' : d.type === 'avoir' ? 'cet avoir' : 'cette facture'
    const qui = [d.clients?.nom, d.objet].filter(Boolean).join(' · ')
    const texte = `${qui ? qui + '\n\n' : ''}Il recevra un numéro et ne pourra plus être modifié.${d.type === 'devis' ? '' : ' Pour le corriger, il faudra créer un avoir.'}`
    let attention = ''
    if (d.type !== 'devis') {
      const m = manques(await chargerEntree(d))
      if (m.length) attention = `Pour la facture électronique, il manque : ${m.join(', ')}.`
    }
    if (!await confirmer({ titre: `Émettre ${quoi} ?`, texte, attention: attention || undefined, bouton: 'Émettre' })) return
    await action('emettre_document', { p_id: d.id })
  }
  async function supprimer(d: Document) {
    if (!await confirmer({ titre: 'Supprimer ce brouillon ?', bouton: 'Supprimer', danger: true, double: true })) return
    const { error } = await supabase.from('documents').delete().eq('id', d.id); if (error) setMsg(error.message); charger()
  }
  async function statut(id: string, s: string) { const { error } = await supabase.from('documents').update({ statut: s }).eq('id', id); if (error) setMsg(error.message); charger() }

  if (voir) return <DocumentVue doc={voir} onClose={() => setVoir(null)} />

  return <>
    <h1>Devis & factures</h1>
    <p className="sous">Un document émis est figé et reçoit un numéro continu. Pour corriger une facture émise : crée un avoir.</p>
    {msg && <p className="alerte">{msg}</p>}
    {!ouvert ? <p><button className="primaire" onClick={() => setOuvert(true)}>+ Nouveau document</button></p> : <div className="bloc">
      <div className="grille">
        <label>Type<select value={type} onChange={e => setType(e.target.value as 'devis' | 'facture')}><option value="devis">Devis</option><option value="facture">Facture</option></select></label>
        {type === 'facture' && <label>Nature<select value={nature} onChange={e => setNature(e.target.value)}>
          {Object.entries(NATURES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
        <label>Client<select value={client} onChange={e => setClient(e.target.value)}><option value="">Choisir…</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
        <label>Objet<input value={objet} onChange={e => setObjet(e.target.value)} /></label>
        {type === 'facture' && <label>Catégorie d'opération<select value={categorie} onChange={e => setCategorie(e.target.value as 'PS' | 'LB' | 'LBPS')}>
          <option value="PS">Prestations de services (travaux)</option><option value="LB">Livraison de biens (vente de matériaux)</option><option value="LBPS">Biens et services</option></select></label>}
        {type === 'facture' && <label>Date de prestation<input type="date" value={prestation} onChange={e => setPrestation(e.target.value)} /></label>}
        {type === 'devis' && <label>Délai d'exécution<input placeholder="ex. 3 semaines" value={delai} onChange={e => setDelai(e.target.value)} /></label>}
        <label>Retenue de garantie (max 5 %)<input type="number" min={0} max={5} step={0.5} value={retenue} onChange={e => setRetenue(Math.min(5, Math.max(0, Number(e.target.value))))} /></label>
      </div>
      <label className="coche"><input type="checkbox" checked={autoliq} onChange={e => setAutoliq(e.target.checked)} /> Sous-traitance : autoliquidation de la TVA (facture à 0 % de TVA)</label>
      <label className="coche"><input type="checkbox" checked={tvaReduite} onChange={e => setTvaReduite(e.target.checked)} /> Travaux à TVA réduite (5,5 % / 10 %) : ajouter la mention d'éligibilité</label>
      {lignes.map((l, i) => <div className="grille lignes" key={i}>
        <input placeholder="Désignation" value={l.designation} onChange={e => maj(i, { designation: e.target.value })} />
        <input type="number" step="0.01" value={l.quantite} onChange={e => maj(i, { quantite: Number(e.target.value) })} />
        <input value={l.unite} onChange={e => maj(i, { unite: e.target.value })} />
        <input type="number" step="0.01" placeholder="Prix HT" value={l.prix_unitaire_cents / 100 || ''} onChange={e => maj(i, { prix_unitaire_cents: Math.round(Number(e.target.value) * 100) })} />
        <select disabled={autoliq} value={autoliq ? 0 : l.tva_taux} onChange={e => maj(i, { tva_taux: Number(e.target.value) })}>
          <option value={20}>TVA 20 %</option><option value={10}>TVA 10 %</option><option value={5.5}>TVA 5,5 %</option><option value={0}>TVA 0 %</option></select>
      </div>)}
      <button onClick={() => setLignes([...lignes, { ...vide }])}>+ Ligne</button>
      <p>Total HT <b>{euros(t.ht)}</b> · TVA <b>{euros(t.tva)}</b> · TTC <b>{euros(t.ttc)}</b></p>
      <button className="primaire" onClick={enregistrer}>Enregistrer en brouillon</button> <button onClick={() => setOuvert(false)}>Annuler</button>
    </div>}
    {docs.map(d => <div className="ligne" key={d.id}>
      <div><b>{libelleDoc(d)}</b> {!d.emis_le && <span className="badge">brouillon</span>}
        <div className="sous">{[d.clients?.nom, d.objet, d.emis_le ? dateFr(d.date_emission) : null].filter(Boolean).join(' · ')}</div></div>
      <div className="actions">
        <button onClick={() => setVoir(d)}>Voir / PDF</button>
        {!d.emis_le && <><button className="primaire" onClick={() => emettre(d)}>Émettre</button><button className="danger" onClick={() => supprimer(d)}>🗑 Supprimer</button></>}
        {d.emis_le && d.type === 'devis' && <button onClick={() => action('devis_vers_facture', { p_devis: d.id })}>→ Facture</button>}
        {d.emis_le && d.type === 'facture' && <button onClick={() => action('creer_avoir', { p_facture: d.id })}>Créer un avoir</button>}
        {d.emis_le && d.type !== 'avoir' && <select value={d.statut} onChange={e => statut(d.id, e.target.value)}>
          {[d.statut, ...STATUTS.filter(s => s !== d.statut)].map(s => <option key={s} value={s}>{LIB_STATUT[s] ?? s}</option>)}</select>}
      </div>
    </div>)}
  </>
}
