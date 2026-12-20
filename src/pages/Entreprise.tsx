import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Legal } from '../lib/types'

interface Ent { nom: string; siret: string | null; tva_numero: string | null; adresse: string | null; code_postal: string | null; ville: string | null; telephone: string | null; email: string | null }

export default function Entreprise() {
  const { entreprise } = useSession()
  const [e, setE] = useState<Ent>({ nom: '', siret: '', tva_numero: '', adresse: '', code_postal: '', ville: '', telephone: '', email: '' })
  const [l, setL] = useState<Partial<Legal>>({ regime_tva: 'reel', zone_decennale: 'France métropolitaine', option_debits: false, delai_paiement_jours: 30 })
  const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false)

  useEffect(() => { (async () => {
    const { data } = await supabase.from('entreprises').select('*').eq('id', entreprise!.id).single()
    if (data) setE(data as Ent)
    const { data: lg } = await supabase.from('entreprise_legal').select('*').eq('entreprise_id', entreprise!.id).maybeSingle()
    if (lg) setL(lg as Legal)
  })() }, [])

  const chaine = (k: keyof Ent) => (e[k] ?? '') as string
  async function enregistrer(ev: FormEvent) {
    ev.preventDefault(); setMsg(''); setOk(false)
    const r1 = await supabase.from('entreprises').update({ nom: e.nom, siret: e.siret || null, tva_numero: e.tva_numero || null,
      adresse: e.adresse || null, code_postal: e.code_postal || null, ville: e.ville || null, telephone: e.telephone || null, email: e.email || null }).eq('id', entreprise!.id)
    const { entreprise_id: _x, ...reste } = l as Legal
    const r2 = await supabase.from('entreprise_legal').upsert({ ...reste, entreprise_id: entreprise!.id }, { onConflict: 'entreprise_id' })
    const err = r1.error ?? r2.error
    if (err) setMsg(err.message); else setOk(true)
  }

  return <>
    <h1>Mon entreprise</h1>
    <p className="sous">Ces informations apparaissent sur tes devis et factures. Elles sont obligatoires pour émettre un document conforme.</p>
    <form onSubmit={enregistrer}>
      <h2>Identité</h2>
      <div className="grille">
        <label>Nom de l'entreprise<input required value={e.nom} onChange={x => setE({ ...e, nom: x.target.value })} /></label>
        <label>Forme juridique<input placeholder="SARL, SASU, EI…" value={l.forme_juridique ?? ''} onChange={x => setL({ ...l, forme_juridique: x.target.value })} /></label>
        <label>Capital social (€)<input type="number" min={0} value={l.capital_cents != null ? l.capital_cents / 100 : ''} onChange={x => setL({ ...l, capital_cents: x.target.value === '' ? null : Math.round(Number(x.target.value) * 100) })} /></label>
        <label>SIRET<input value={chaine('siret')} onChange={x => setE({ ...e, siret: x.target.value })} /></label>
        <label>RCS / RM<input placeholder="RCS Nantes 123 456 789" value={l.rcs ?? ''} onChange={x => setL({ ...l, rcs: x.target.value })} /></label>
        <label>N° de TVA intracommunautaire<input value={chaine('tva_numero')} onChange={x => setE({ ...e, tva_numero: x.target.value })} /></label>
        <label>Délai de paiement (jours)<input type="number" min={0} max={60} value={l.delai_paiement_jours ?? 30} onChange={x => setL({ ...l, delai_paiement_jours: Math.min(60, Math.max(0, Number(x.target.value))) })} /></label>
        <label>Régime de TVA<select value={l.regime_tva} onChange={x => setL({ ...l, regime_tva: x.target.value as 'reel' | 'franchise' })}>
          <option value="reel">Assujetti à la TVA</option><option value="franchise">Franchise en base (micro-entreprise)</option></select></label>
      </div>
      <label className="coche"><input type="checkbox" checked={!!l.option_debits} onChange={x => setL({ ...l, option_debits: x.target.checked })} /> J'ai opté pour le paiement de la TVA d'après les débits (TVA due dès la facture, pas à l'encaissement) : mention obligatoire sur les factures de prestations de services</label>
      <h2>Coordonnées</h2>
      <div className="grille">
        <label>Adresse<input value={chaine('adresse')} onChange={x => setE({ ...e, adresse: x.target.value })} /></label>
        <label>Code postal<input value={chaine('code_postal')} onChange={x => setE({ ...e, code_postal: x.target.value })} /></label>
        <label>Ville<input value={chaine('ville')} onChange={x => setE({ ...e, ville: x.target.value })} /></label>
        <label>Téléphone<input value={chaine('telephone')} onChange={x => setE({ ...e, telephone: x.target.value })} /></label>
        <label>E-mail<input type="email" value={chaine('email')} onChange={x => setE({ ...e, email: x.target.value })} /></label>
      </div>
      <h2>Assurance décennale</h2>
      <p className="sous">À indiquer sur les devis et factures de travaux, avec l'attestation d'assurance à joindre.</p>
      <div className="grille">
        <label>Assureur<input value={l.assureur_decennale ?? ''} onChange={x => setL({ ...l, assureur_decennale: x.target.value })} /></label>
        <label>N° de contrat<input value={l.police_decennale ?? ''} onChange={x => setL({ ...l, police_decennale: x.target.value })} /></label>
        <label>Zone géographique<input value={l.zone_decennale ?? ''} onChange={x => setL({ ...l, zone_decennale: x.target.value })} /></label>
      </div>
      <h2>Paiement</h2>
      <div className="grille">
        <label>IBAN<input value={l.iban ?? ''} onChange={x => setL({ ...l, iban: x.target.value })} /></label>
        <label>BIC<input value={l.bic ?? ''} onChange={x => setL({ ...l, bic: x.target.value })} /></label>
      </div>
      <label>Conditions de paiement<input value={l.conditions_paiement ?? ''} onChange={x => setL({ ...l, conditions_paiement: x.target.value })} /></label>
      <label>Mentions de recouvrement (pénalités de retard, indemnité de 40 €)
        <textarea rows={3} style={{ font: 'inherit', padding: 9, borderRadius: 8, border: '1px solid var(--bord)', background: '#17181c', color: 'var(--texte)' }}
          value={l.mentions_recouvrement ?? ''} onChange={x => setL({ ...l, mentions_recouvrement: x.target.value })} /></label>
      {msg && <p className="alerte">{msg}</p>}{ok && <p className="ok">Enregistré.</p>}
      <p><button className="primaire">Enregistrer</button></p>
    </form>
  </>
}
