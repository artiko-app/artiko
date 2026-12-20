import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { calcul, signe, TYPES } from '../lib/documents'
import { aaaammjj, csv, decimal, montant, telecharger, tsv } from '../lib/telecharger'
import { duree } from '../lib/format'
import type { Document, HeureJour, Ligne, Membre } from '../lib/types'

const moisCourant = () => new Date().toISOString().slice(0, 7)
const bornes = (mois: string) => {
  const [a, m] = mois.split('-').map(Number)
  return { debut: `${mois}-01`, fin: new Date(a, m, 0).toLocaleDateString('sv-SE'), a, m }
}
const COMPTE_TVA: Record<string, [string, string]> = { '20': ['445712', 'TVA collectée 20 %'], '10': ['445713', 'TVA collectée 10 %'], '5.5': ['445714', 'TVA collectée 5,5 %'] }

export default function Comptabilite() {
  const { entreprise } = useSession()
  const [mois, setMois] = useState(moisCourant()); const [msg, setMsg] = useState('')

  async function heures() {
    setMsg(''); const { debut, fin } = bornes(mois)
    const [h, m, c] = await Promise.all([
      supabase.from('heures_jours').select('*').gte('jour', debut).lte('jour', fin).order('jour'),
      supabase.from('membres').select('*'), supabase.from('chantiers').select('id, nom')])
    if (h.error) return setMsg(h.error.message)
    const noms = new Map(((m.data ?? []) as Membre[]).map(x => [x.id, `${x.nom} ${x.prenom}`]))
    const chantiers = new Map(((c.data ?? []) as { id: string; nom: string }[]).map(x => [x.id, x.nom]))
    const rows = ((h.data ?? []) as HeureJour[]).sort((a, b) => (noms.get(a.membre_id) ?? '').localeCompare(noms.get(b.membre_id) ?? '') || a.jour.localeCompare(b.jour))
    const detail = [['Salarié', 'Date', 'Statut', 'Chantier', 'Début', 'Pause (min)', 'Fin', 'Heures', 'Heures (décimal)', 'Repas', 'Validé par le patron'],
      ...rows.map(r => [noms.get(r.membre_id), r.jour, r.statut_jour, r.chantier_id ? chantiers.get(r.chantier_id) : '', r.debut?.slice(0, 5), r.pause_minutes, r.fin?.slice(0, 5),
        duree(r.minutes_travaillees), decimal(r.minutes_travaillees / 60), r.repas ? 'oui' : 'non', r.validation === 'fait' ? 'oui' : 'non'])]
    const total = new Map<string, { min: number; jours: number; repas: number; conges: number; absences: number; nonValides: number }>()
    for (const r of rows) {
      const k = noms.get(r.membre_id) ?? '?'; const t = total.get(k) ?? { min: 0, jours: 0, repas: 0, conges: 0, absences: 0, nonValides: 0 }
      t.min += r.minutes_travaillees; if (r.statut_jour === 'present') t.jours++; if (r.repas) t.repas++
      if (r.statut_jour === 'conge') t.conges++; if (r.statut_jour === 'absent') t.absences++; if (r.validation !== 'fait') t.nonValides++
      total.set(k, t)
    }
    const synth = [['Salarié', 'Jours travaillés', 'Heures', 'Heures (décimal)', 'Repas', 'Jours de congé', 'Jours d\'absence', 'Jours non validés'],
      ...[...total].map(([k, t]) => [k, t.jours, duree(t.min), decimal(t.min / 60), t.repas, t.conges, t.absences, t.nonValides])]
    telecharger(`heures-detail-${mois}.csv`, csv(detail)); telecharger(`heures-recap-${mois}.csv`, csv(synth))
  }

  async function charger() {
    const { debut, fin } = bornes(mois)
    const d = await supabase.from('documents').select('*, clients(nom)').gte('date_emission', debut).lte('date_emission', fin).order('numero')
    if (d.error) throw new Error(d.error.message)
    const docs = ((d.data ?? []) as (Document & { clients: { nom: string } | null })[]).filter(x => x.emis_le && x.type !== 'devis')
    const l = await supabase.from('document_lignes').select('*')
    const lignes = (l.data ?? []) as (Ligne & { document_id: string })[]
    return docs.map(doc => ({ doc, t: calcul(lignes.filter(x => x.document_id === doc.id)) }))
      .filter(x => x.t.ttc !== 0)
      .sort((a, b) => (a.doc.emis_le ?? '').localeCompare(b.doc.emis_le ?? '') || (a.doc.numero ?? '').localeCompare(b.doc.numero ?? ''))
  }

  async function journalVentes() {
    setMsg('')
    try {
      const rows = await charger()
      const sortie = [['Date', 'N° pièce', 'Type', 'Client', 'Objet', 'Total HT', 'TVA 5,5 %', 'TVA 10 %', 'TVA 20 %', 'Total TVA', 'Total TTC', 'Retenue de garantie', 'Autoliquidation', 'Statut'],
        ...rows.map(({ doc, t }) => { const s = signe(doc.type), r = Math.round(t.ttc * doc.retenue_garantie_pct / 100)
          return [doc.date_emission, doc.numero, TYPES[doc.type], doc.clients?.nom, doc.objet, montant(t.ht * s), montant((t.parTaux['5.5']?.tva ?? 0) * s),
            montant((t.parTaux['10']?.tva ?? 0) * s), montant((t.parTaux['20']?.tva ?? 0) * s), montant(t.tva * s), montant(t.ttc * s), montant(r * s), doc.autoliquidation ? 'oui' : 'non', doc.statut] })]
      if (rows.length === 0) return setMsg('Aucun document émis sur cette période.')
      telecharger(`journal-ventes-${mois}.csv`, csv(sortie))
    } catch (e) { setMsg((e as Error).message) }
  }

  async function fec() {
    setMsg('')
    try {
      const { data: ent } = await supabase.from('entreprises').select('siret').eq('id', entreprise!.id).single()
      const siren = String((ent as { siret: string | null } | null)?.siret ?? '').replace(/\s/g, '').slice(0, 9)
      if (siren.length !== 9) return setMsg('Renseigne ton SIRET dans « Mon entreprise » : le nom du fichier FEC contient le SIREN.')
      const rows = await charger(); if (!rows.length) return setMsg('Aucun document émis sur cette période.')
      const { debut, fin, a, m } = bornes(mois)
      const L: unknown[][] = [['JournalCode', 'JournalLib', 'EcritureNum', 'EcritureDate', 'CompteNum', 'CompteLib', 'CompAuxNum', 'CompAuxLib', 'PieceRef', 'PieceDate', 'EcritureLib',
        'Debit', 'Credit', 'EcritureLet', 'DateLet', 'ValidDate', 'Montantdevise', 'Idevise']]
      let n = 0
      for (const { doc, t } of rows) {
        n++; const num = String(n); const date = aaaammjj(doc.date_emission), valid = aaaammjj((doc.emis_le ?? doc.date_emission))
        const aux = 'C' + (doc.client_id ?? '').replace(/-/g, '').slice(0, 8).toUpperCase(), auxLib = doc.clients?.nom ?? ''
        const lib = `${TYPES[doc.type]} ${doc.numero} ${auxLib}`.trim(); const av = doc.type === 'avoir'
        const ret = Math.round(t.ttc * doc.retenue_garantie_pct / 100)
        const ligne = (cpt: string, cl: string, ca: string, cal: string, dc: number, cr: number) =>
          L.push(['VT', 'Journal des ventes', num, date, cpt, cl, ca, cal, doc.numero, date, lib, decimal(dc / 100), decimal(cr / 100), '', '', valid, '', ''])
        const clientD = t.ttc - ret
        if (!av) ligne('411000', 'Clients', aux, auxLib, clientD, 0); else ligne('411000', 'Clients', aux, auxLib, 0, clientD)
        if (ret > 0) { if (!av) ligne('411700', 'Clients - retenues de garantie', aux, auxLib, ret, 0); else ligne('411700', 'Clients - retenues de garantie', aux, auxLib, 0, ret) }
        if (!av) ligne('706000', 'Prestations de services', '', '', 0, t.ht); else ligne('706000', 'Prestations de services', '', '', t.ht, 0)
        for (const [taux, v] of Object.entries(t.parTaux)) {
          if (!v.tva) continue; const [cpt, cl] = COMPTE_TVA[taux] ?? ['445710', `TVA collectée ${taux} %`]
          if (!av) ligne(cpt, cl, '', '', 0, v.tva); else ligne(cpt, cl, '', '', v.tva, 0)
        }
      }
      void debut; void fin; void a; void m
      telecharger(`${siren}FEC${fin.replaceAll('-', '')}.txt`, tsv(L), 'text/plain;charset=utf-8')
    } catch (e) { setMsg((e as Error).message) }
  }

  async function toutExporter() {
    setMsg('')
    const tables = ['clients', 'chantiers', 'documents', 'document_lignes', 'membres', 'heures_jours', 'materiel_signalements', 'planning']
    const sortie: Record<string, unknown> = { export_le: new Date().toISOString(), entreprise: entreprise!.nom }
    for (const t of tables) {
      const r = await supabase.from(t).select('*'); if (r.error) return setMsg(`${t} : ${r.error.message}`)
      sortie[t] = r.data
    }
    telecharger(`artiko-export-complet-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(sortie, null, 2), 'application/json;charset=utf-8')
  }

  return <>
    <h1>Comptabilité</h1>
    <p className="sous">Exports à envoyer à ton comptable ou à importer dans ton logiciel (Pennylane, Indy, Tiime, Sage, EBP…). Fichiers lisibles directement dans Excel.</p>
    <div className="bloc"><label>Mois<input type="month" value={mois} onChange={e => setMois(e.target.value)} /></label></div>
    {msg && <p className="alerte">{msg}</p>}
    <div className="bloc"><h2>Heures des salariés</h2>
      <p className="sous">Deux fichiers : le détail jour par jour, et le récapitulatif par salarié (heures, repas, congés, absences). Prépare la paie.</p>
      <button className="primaire" onClick={heures}>Télécharger les heures (Excel)</button></div>
    <div className="bloc"><h2>Journal des ventes</h2>
      <p className="sous">Devis exclus. Toutes les factures et tous les avoirs émis du mois, avec la TVA par taux.</p>
      <button className="primaire" onClick={journalVentes}>Télécharger le journal des ventes</button></div>
    <div className="bloc"><h2>Écritures de ventes au format FEC</h2>
      <p className="sous">18 colonnes officielles, séparateur tabulation, dates AAAAMMJJ. Comptes par défaut : 411 clients, 706 prestations, 44571x TVA collectée. Ton comptable peut les remapper.</p>
      <button className="primaire" onClick={fec}>Télécharger le fichier FEC</button></div>
    <div className="bloc"><h2>Toutes mes données</h2>
      <p className="sous">Un seul fichier avec tes clients, chantiers, devis, factures, lignes, équipe et heures. Tu peux le demander à tout moment, même si ton abonnement est inactif.</p>
      <button onClick={toutExporter}>Exporter toutes mes données</button></div>
    <p className="sous">Ces exports reprennent les ventes. Le FEC officiel complet (achats, banque, paie) est produit par ton logiciel de comptabilité.</p>
  </>
}
