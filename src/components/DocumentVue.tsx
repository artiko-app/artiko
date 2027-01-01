import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr, euros } from '../lib/format'
import { calcul, libelleDoc, MENTION_AUTOLIQUIDATION, MENTION_FRANCHISE, NATURES, signe } from '../lib/documents'
import { telechargerBrut } from '../lib/telecharger'
import { chargerEntree } from '../lib/factureDonnees'
import { construireXml, manques as manquesFx, type Entree } from '../lib/facturx'
import type { Client, Document, Legal, Ligne } from '../lib/types'

interface Ent { nom: string; siret: string | null; tva_numero: string | null; adresse: string | null; code_postal: string | null; ville: string | null; telephone: string | null; email: string | null }

// Vue imprimable : le navigateur sait l'enregistrer en PDF (Imprimer > Enregistrer au format PDF).
export default function DocumentVue({ doc, onClose }: { doc: Document; onClose: () => void }) {
  const [ent, setEnt] = useState<Ent | null>(null)
  const [lg, setLg] = useState<Legal | null>(null)
  const [cl, setCl] = useState<Client & { adresse?: string; code_postal?: string; siret?: string } | null>(null)
  const [lignes, setLignes] = useState<Ligne[]>([])
  const [fx, setFx] = useState<Entree | null>(null); const [fxMsg, setFxMsg] = useState(''); const [fxOccupe, setFxOccupe] = useState(false)
  const [admin, setAdmin] = useState(false); const [verif, setVerif] = useState('')
  useEffect(() => { supabase.rpc('suis_admin_artiko').then(({ data }) => setAdmin(data === true)) }, [])
  useEffect(() => { (async () => {
    const e = await supabase.from('entreprises').select('*').eq('id', (doc as any).entreprise_id).single(); setEnt(e.data as Ent)
    setLg((await supabase.from('entreprise_legal').select('*').eq('entreprise_id', (doc as any).entreprise_id).maybeSingle()).data as Legal | null)
    if (doc.client_id) setCl((await supabase.from('clients').select('*').eq('id', doc.client_id).single()).data as any)
    if (doc.type !== 'devis') setFx(await chargerEntree(doc))
    setLignes(((await supabase.from('document_lignes').select('*').eq('document_id', doc.id).order('ordre')).data ?? []) as Ligne[])
  })() }, [doc.id])

  const t = calcul(lignes), s = signe(doc.type)
  const retenue = Math.round(t.ttc * doc.retenue_garantie_pct / 100)
  const manques = [!ent?.siret && 'SIRET', !ent?.adresse && 'adresse', !lg?.forme_juridique && 'forme juridique', !lg?.assureur_decennale && 'assurance décennale',
    lg?.regime_tva !== 'franchise' && !ent?.tva_numero && 'n° de TVA'].filter(Boolean)
  const m = (c: number) => euros(c * s)
  const fxManques = fx ? manquesFx(fx) : []
  const nomFx = `${(doc.numero ?? 'brouillon').replace(/[^A-Za-z0-9._-]/g, '_')}`
  async function pdfFacturX() {
    if (!fx) return; setFxOccupe(true); setFxMsg('')
    try { const { construirePdfFacturX } = await import('../lib/facturxPdf'); const r = await construirePdfFacturX(fx)
      telechargerBrut(`${nomFx}-facturx.pdf`, r.pdf, 'application/pdf') }
    catch (e) { setFxMsg(e instanceof Error ? e.message : 'Erreur de génération') } finally { setFxOccupe(false) }
  }
  async function verifierSuperPdp() {
    if (!fx) return; setFxOccupe(true); setVerif('Vérification…')
    try {
      const { construirePdfFacturX } = await import('../lib/facturxPdf'); const r = await construirePdfFacturX(fx)
      let bin = ''; const ch = 0x8000; for (let i = 0; i < r.pdf.length; i += ch) bin += String.fromCharCode(...r.pdf.subarray(i, i + ch))
      const { data, error } = await supabase.functions.invoke('superpdp', { body: { action: 'valider', pdf_base64: btoa(bin) } })
      setVerif(JSON.stringify(error ? { erreur: error.message } : data, null, 2).slice(0, 4000))
    } catch (e) { setVerif(e instanceof Error ? e.message : 'Erreur') } finally { setFxOccupe(false) }
  }
  const xmlFacturX = () => fx && telechargerBrut(`${nomFx}-facturx.xml`, construireXml(fx), 'application/xml')

  return <div className="vue-doc">
    <div className="vue-actions no-print">
      <button onClick={onClose}>← Retour</button>
      <button className="primaire" onClick={() => window.print()}>Imprimer / Enregistrer en PDF</button>
      {doc.emis_le && fx && <>
        <button disabled={fxOccupe} onClick={pdfFacturX}>{fxOccupe ? 'Création…' : 'Télécharger Factur-X (PDF)'}</button>
        <button onClick={xmlFacturX}>Télécharger le XML</button>
        {admin && doc.type !== 'devis' && <button disabled={fxOccupe} onClick={verifierSuperPdp}>🛡️ Faire vérifier par Super PDP</button>}</>}
      {manques.length > 0 && <span className="alerte">Complète « Mon entreprise » : manque {manques.join(', ')}.</span>}
    </div>
    {doc.emis_le && fx && fxManques.length > 0 && <p className="alerte no-print">Facture électronique incomplète : il manque {fxManques.join(', ')}. Cette facture est figée : pour la corriger, crée un avoir puis une nouvelle facture.</p>}
    {fxMsg && <p className="alerte no-print">{fxMsg}</p>}
    {verif && <pre className="adm-sortie no-print">{verif}</pre>}
    <div className="feuille">
      <div className="feuille-tete">
        <div><b className="gros">{ent?.nom}</b><br />{ent?.adresse}<br />{[ent?.code_postal, ent?.ville].filter(Boolean).join(' ')}<br />
          {ent?.telephone}{ent?.email ? ` · ${ent.email}` : ''}<br />
          {lg?.forme_juridique}{lg?.capital_cents != null ? ` au capital de ${euros(lg.capital_cents)}` : ''}<br />
          {ent?.siret && <>SIRET {ent.siret}<br /></>}{lg?.rcs}{lg?.rcs && <br />}
          {lg?.regime_tva !== 'franchise' && ent?.tva_numero && <>TVA intracommunautaire {ent.tva_numero}</>}</div>
        <div className="droite"><b className="gros">{libelleDoc(doc)}</b><br />
          Date : {dateFr(doc.date_emission)}<br />
          {doc.date_prestation && <>Date de prestation : {dateFr(doc.date_prestation)}<br /></>}
          {doc.type === 'devis' && <>Validité : {doc.validite_jours} jours<br /></>}
          {doc.type === 'facture' && doc.nature !== 'standard' && <b>{NATURES[doc.nature]}<br /></b>}
          <div className="client-bloc"><b>{cl?.nom}</b><br />{cl?.adresse}<br />{[cl?.code_postal, cl?.ville].filter(Boolean).join(' ')}{cl?.siret && <><br />SIRET {cl.siret}</>}</div></div>
      </div>
      {doc.objet && <p><b>Objet :</b> {doc.objet}</p>}
      <table>
        <thead><tr><th>Désignation</th><th>Qté</th><th>Unité</th><th>PU HT</th><th>TVA</th><th>Total HT</th></tr></thead>
        <tbody>{lignes.map((l, i) => <tr key={i}><td>{l.designation}</td><td>{l.quantite}</td><td>{l.unite}</td>
          <td>{euros(l.prix_unitaire_cents)}</td><td>{l.tva_taux} %</td><td>{m(Math.round(l.quantite * l.prix_unitaire_cents))}</td></tr>)}</tbody>
      </table>
      <div className="totaux">
        <div>Total HT <b>{m(t.ht)}</b></div>
        {Object.entries(t.parTaux).map(([k, v]) => <div key={k}>TVA {k} % sur {m(v.base)} <b>{m(v.tva)}</b></div>)}
        <div className="gros">Total TTC <b>{m(t.ttc)}</b></div>
        {retenue > 0 && <><div>Retenue de garantie {doc.retenue_garantie_pct} % <b>− {m(retenue)}</b></div><div className="gros">Net à payer <b>{m(t.ttc - retenue)}</b></div></>}
      </div>
      <div className="mentions">
        {doc.autoliquidation && <p>{MENTION_AUTOLIQUIDATION} N° de TVA du client : à renseigner par le client.</p>}
        {lg?.regime_tva === 'franchise' && <p>{MENTION_FRANCHISE}</p>}
        {doc.mention_tva_reduite && <p>{doc.mention_tva_reduite}</p>}
        {doc.type === 'devis' && <p>Devis {doc.devis_payant ? 'payant' : 'gratuit'}.{doc.delai_execution && ` Délai d'exécution : ${doc.delai_execution}.`} Devis reçu avant l'exécution des travaux : bon pour accord, date et signature du client précédées de la mention « Bon pour accord ».</p>}
        {doc.type === 'facture' && <><p>{lg?.conditions_paiement}</p><p>{lg?.mentions_recouvrement}</p>
          {lg?.iban && <p>Règlement par virement : IBAN {lg.iban}{lg.bic ? ` · BIC ${lg.bic}` : ''}</p>}</>}
        {doc.type === 'avoir' && <p>Avoir à valoir sur la facture d'origine.</p>}
        {lg?.assureur_decennale && <p>Assurance responsabilité civile décennale : {lg.assureur_decennale}{lg.police_decennale ? `, contrat n° ${lg.police_decennale}` : ''}, couverture géographique : {lg.zone_decennale}.</p>}
        {doc.hash && <p className="petit">Empreinte d'intégrité : {doc.hash.slice(0, 24)}…</p>}
      </div>
    </div>
  </div>
}
