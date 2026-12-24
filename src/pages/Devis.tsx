import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr, euros } from '../lib/format'
import { calcul, libelleDoc, MENTION_TVA_REDUITE, NATURES } from '../lib/documents'
import DocumentVue from '../components/DocumentVue'
import { chargerEntree } from '../lib/factureDonnees'
import { manques } from '../lib/facturx'
import Articles from '../components/Articles'
import type { Article, Client, Document, Ligne } from '../lib/types'
import { useDialogues } from '../lib/dialogues'


const vide: Ligne = { designation: '', quantite: 1, unite: 'u', prix_unitaire_cents: 0, tva_taux: 10 }
const STATUTS = ['envoye', 'accepte', 'refuse', 'paye', 'annule']
const LIB_STATUT: Record<string, string> = { envoye: '📤 Envoyé', accepte: '✅ Accepté', refuse: '❌ Refusé', paye: '💶 Payé', annule: '🚫 Annulé', brouillon: 'Brouillon' }

export default function Devis() {
  const { confirmer, saisir } = useDialogues()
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
  const [articles, setArticles] = useState<Article[]>([]); const [biblio, setBiblio] = useState(false)
  const [rech, setRech] = useState(''); const [lien, setLien] = useState<{ id: string; url: string; numero: string; client: string } | null>(null)

  async function charger() {
    setDocs(((await supabase.from('documents').select('*, clients(nom)').order('created_at', { ascending: false })).data ?? []) as Document[])
    setClients(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
    setArticles(((await supabase.from('articles').select('*').order('designation')).data ?? []) as Article[])
  }
  useEffect(() => { charger() }, [])

  const t = calcul(autoliq ? lignes.map(l => ({ ...l, tva_taux: 0 })) : lignes)
  const maj = (i: number, p: Partial<Ligne>) => setLignes(lignes.map((l, k) => k === i ? { ...l, ...p } : l))
  function designer(i: number, texte: string) {
    const a = articles.find(x => x.designation.toLowerCase() === texte.trim().toLowerCase())
    maj(i, a ? { designation: a.designation, unite: a.unite, prix_unitaire_cents: a.prix_unitaire_cents, tva_taux: a.tva_taux } : { designation: texte })
  }
  async function acompte(d: Document) {
    setMsg('')
    const r = await saisir('Acompte : pourcentage du devis à facturer', '30', 'Créer')
    if (!r) return
    const pct = Number(r.replace(',', '.').replace('%', ''))
    if (!(pct > 0 && pct <= 100)) return setMsg('Le pourcentage doit être entre 1 et 100.')
    const src = ((await supabase.from('document_lignes').select('*').eq('document_id', d.id)).data ?? []) as Ligne[]
    const parTaux = new Map<number, number>(); src.forEach(l => parTaux.set(l.tva_taux, (parTaux.get(l.tva_taux) ?? 0) + Math.round(l.quantite * l.prix_unitaire_cents)))
    const { data, error } = await supabase.from('documents').insert({ entreprise_id: entreprise!.id, type: 'facture', nature: 'acompte', client_id: d.client_id, chantier_id: d.chantier_id,
      objet: d.objet, autoliquidation: d.autoliquidation, mention_tva_reduite: d.mention_tva_reduite, document_origine_id: d.id, categorie_operation: 'PS' }).select('id').single()
    if (error) return setMsg(error.message)
    const { error: e2 } = await supabase.from('document_lignes').insert([...parTaux].map(([taux, ht], i) => ({ document_id: data.id, ordre: i,
      designation: `Acompte de ${pct} % sur devis ${d.numero ?? ''}${d.objet ? ' — ' + d.objet : ''}`.trim(), quantite: 1, unite: 'u', prix_unitaire_cents: Math.round(ht * pct / 100), tva_taux: taux })))
    if (e2) return setMsg(e2.message)
    setMsg(`✅ Facture d’acompte de ${pct} % créée en brouillon : relis-la puis clique sur Émettre.`); charger()
  }
  async function lienSignature(d: Document) {
    setMsg('')
    const { data, error } = await supabase.rpc('lien_signature', { p_id: d.id })
    if (error) return setMsg(error.message)
    setLien({ id: d.id, url: `${window.location.origin}/signer/${data}`, numero: d.numero ?? '', client: d.clients?.nom ?? '' })
  }
  async function copier(url: string) {
    try { await navigator.clipboard.writeText(url); setMsg('✅ Lien copié.') } catch { setMsg('Copie impossible : sélectionne le lien et copie-le à la main.') }
  }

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
    {msg && <p className={msg.startsWith('✅') ? 'ok' : 'alerte'}>{msg}</p>}
    {!ouvert ? <p className="actions"><button className="primaire" onClick={() => setOuvert(true)}>+ Nouveau document</button> <button onClick={() => setBiblio(!biblio)}>📚 Mes articles{articles.length ? ` (${articles.length})` : ''}</button></p> : <div className="bloc">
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
        <input list="liste-articles" placeholder="Désignation" value={l.designation} onChange={e => designer(i, e.target.value)} />
        <input type="number" step="0.01" value={l.quantite} onChange={e => maj(i, { quantite: Number(e.target.value) })} />
        <input value={l.unite} onChange={e => maj(i, { unite: e.target.value })} />
        <input type="number" step="0.01" placeholder="Prix HT" value={l.prix_unitaire_cents / 100 || ''} onChange={e => maj(i, { prix_unitaire_cents: Math.round(Number(e.target.value) * 100) })} />
        <select disabled={autoliq} value={autoliq ? 0 : l.tva_taux} onChange={e => maj(i, { tva_taux: Number(e.target.value) })}>
          <option value={20}>TVA 20 %</option><option value={10}>TVA 10 %</option><option value={5.5}>TVA 5,5 %</option><option value={0}>TVA 0 %</option></select>
      </div>)}
      <datalist id="liste-articles">{articles.map(a => <option key={a.id} value={a.designation} />)}</datalist>
      <button onClick={() => setLignes([...lignes, { ...vide }])}>+ Ligne</button>
      <p>Total HT <b>{euros(t.ht)}</b> · TVA <b>{euros(t.tva)}</b> · TTC <b>{euros(t.ttc)}</b></p>
      <button className="primaire" onClick={enregistrer}>Enregistrer en brouillon</button> <button onClick={() => setOuvert(false)}>Annuler</button>
    </div>}
    {biblio && !ouvert && <Articles liste={articles} onChange={charger} />}
    {docs.length > 5 && <input type="search" className="recherche" placeholder="Chercher un devis ou une facture…" value={rech} onChange={e => setRech(e.target.value)} />}
    {docs.filter(d => !rech || [d.numero, d.clients?.nom, d.objet, d.signe_nom].filter(Boolean).join(' ').toLowerCase().includes(rech.toLowerCase())).map(d => <div key={d.id}><div className="ligne">
      <div><b>{libelleDoc(d)}</b> {!d.emis_le && <span className="badge">brouillon</span>}{d.signe_le && <span className="badge signe">✍️ signé</span>}
        <div className="sous">{[d.clients?.nom, d.objet, d.emis_le ? dateFr(d.date_emission) : null, d.signe_nom ? `signé par ${d.signe_nom}` : null].filter(Boolean).join(' · ')}</div>
</div>
      <div className="actions">
        <button onClick={() => setVoir(d)}>Voir / PDF</button>
        {!d.emis_le && <><button className="primaire" onClick={() => emettre(d)}>Émettre</button><button className="danger" onClick={() => supprimer(d)}>🗑 Supprimer</button></>}
        {d.emis_le && d.type === 'devis' && !d.signe_le && d.statut !== 'refuse' && d.statut !== 'annule' && <button className="primaire" onClick={() => lienSignature(d)}>✍️ Faire signer</button>}
        {d.emis_le && d.type === 'devis' && <button onClick={() => acompte(d)}>Acompte</button>}
        {d.emis_le && d.type === 'devis' && <button onClick={() => action('devis_vers_facture', { p_devis: d.id })}>→ Facture</button>}
        {d.emis_le && d.type === 'facture' && <button onClick={() => action('creer_avoir', { p_facture: d.id })}>Créer un avoir</button>}
        {d.emis_le && d.type !== 'avoir' && <select value={d.statut} onChange={e => statut(d.id, e.target.value)}>
          {[d.statut, ...STATUTS.filter(s => s !== d.statut)].map(s => <option key={s} value={s}>{LIB_STATUT[s] ?? s}</option>)}</select>}
      </div>
    </div>
{lien?.id === d.id && <div className="lien-signature"><input readOnly value={lien.url} onFocus={e => e.target.select()} />
          <p className="actions"><button className="primaire" onClick={() => copier(lien.url)}>📋 Copier le lien</button>
            <a className="bouton" href={`https://wa.me/?text=${encodeURIComponent(`Bonjour, voici le devis ${lien.numero} à signer : ${lien.url}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="bouton" href={`sms:?&body=${encodeURIComponent(`Bonjour, voici le devis ${lien.numero} à signer : ${lien.url}`)}`}>SMS</a>
            <a className="bouton" href={`mailto:?subject=${encodeURIComponent(`Devis ${lien.numero}`)}&body=${encodeURIComponent(`Bonjour,\n\nVoici votre devis à consulter et signer en ligne :\n${lien.url}\n\nCordialement`)}`}>E-mail</a>
            <button onClick={() => setLien(null)}>✕ Fermer</button></p></div>}
    </div>)}
  </>
}
