import MaterielPrevu from '../components/MaterielPrevu'
import PlanningChantier from '../components/PlanningChantier'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr, iso } from '../lib/format'
import { ouvrirDocument, telechargerDocument } from '../lib/fichiers'

interface Ch { id: string; nom: string; adresse: string | null; code_postal: string | null; ville: string | null; description: string | null; statut: string; date_debut: string | null; date_fin: string | null }
interface Doc { id: string; nom: string; chemin: string; chantier_id: string }
type Onglet = 'cours' | 'venir' | 'finis'

const court = (j: string) => new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')
const itineraire = (c: Ch) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '))}`

/** Planning du salarié : une ligne par chantier, rangés en « en cours », « à venir » et « terminés ». */
export default function Planning() {
  const [chantiers, setChantiers] = useState<Ch[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [jours, setJours] = useState<{ jour: string; chantier_id: string }[]>([])
  const [onglet, setOnglet] = useState<Onglet | null>(null); const [ouvert, setOuvert] = useState<string | null>(null); const [charge, setCharge] = useState(false)
  const auj = iso(new Date())
  useEffect(() => { (async () => {
    setChantiers(((await supabase.from('chantiers').select('id, nom, adresse, code_postal, ville, description, statut, date_debut, date_fin')).data ?? []) as Ch[])
    setDocs(((await supabase.from('chantier_documents').select('*')).data ?? []) as Doc[])
    setJours(((await supabase.from('planning').select('jour, chantier_id').gte('jour', auj).order('jour').limit(200)).data ?? []) as { jour: string; chantier_id: string }[])
    setCharge(true)
  })() }, [])

  const joursDe = (id: string) => jours.filter(j => j.chantier_id === id).map(j => j.jour)
  const classes = useMemo(() => {
    const r: Record<Onglet, Ch[]> = { cours: [], venir: [], finis: [] }
    for (const c of chantiers) {
      if (c.statut === 'annule') continue
      if (c.statut === 'termine') r.finis.push(c)
      else if (c.statut === 'en_pause') r.venir.push(c)
      else if (c.statut === 'en_cours' || joursDe(c.id).includes(auj)) r.cours.push(c)
      else r.venir.push(c)
    }
    r.venir.sort((a, b) => (joursDe(a.id)[0] ?? a.date_debut ?? '9').localeCompare(joursDe(b.id)[0] ?? b.date_debut ?? '9'))
    r.finis.sort((a, b) => (b.date_fin ?? '').localeCompare(a.date_fin ?? ''))
    return r
  }, [chantiers, jours])
  const actif: Onglet = onglet ?? (classes.cours.length ? 'cours' : classes.venir.length ? 'venir' : classes.finis.length ? 'finis' : 'cours')
  const TITRES: Record<Onglet, string> = { cours: 'En cours', venir: 'À venir', finis: 'Terminés' }
  const VIDES: Record<Onglet, string> = { cours: 'Aucun chantier en cours pour le moment.', venir: 'Aucun chantier à venir.', finis: 'Aucun chantier terminé.' }

  function etiquette(c: Ch) {
    const j = joursDe(c.id)
    if (c.statut === 'termine') return c.date_fin ? `Fini le ${dateFr(c.date_fin)}` : 'Terminé'
    if (c.statut === 'en_pause') return '⏸ En pause'
    if (j[0] === auj) return "Aujourd'hui"
    if (j[0]) return court(j[0])
    return c.date_debut ? `Dès le ${dateFr(c.date_debut)}` : 'Date à venir'
  }

  return <>
    <h1>Mon planning</h1>
    <div className="plan-onglets" role="tablist">
      {(['cours', 'venir', 'finis'] as Onglet[]).map(o => <button key={o} role="tab" aria-selected={actif === o} className={actif === o ? 'actif' : ''} onClick={() => { setOnglet(o); setOuvert(null) }}>
        {TITRES[o]}<i>{classes[o].length}</i></button>)}
    </div>
    {charge && classes[actif].length === 0 && <p className="sous plan-vide">{VIDES[actif]}</p>}
    <div className="plan-liste">
      {classes[actif].map(c => {
        const j = joursDe(c.id); const mesDocs = docs.filter(d => d.chantier_id === c.id); const adr = [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ')
        const o = ouvert === c.id
        return <div key={c.id} className={'plan-ligne ' + actif + (o ? ' ouvert' : '')}>
          <button className="plan-tete" aria-expanded={o} onClick={() => setOuvert(o ? null : c.id)}>
            <span className="plan-point" />
            <span className="plan-nom"><b>{c.nom}</b>{c.ville && <small>{c.ville}</small>}</span>
            <span className={'plan-date' + (j[0] === auj ? ' auj' : '')}>{etiquette(c)}</span>
            <span className="plan-fleche">›</span>
          </button>
          {o && <div className="plan-detail">
            {adr && <a className="acc-adresse" href={itineraire(c)} target="_blank" rel="noreferrer"><span>📍</span><span>{adr}</span><b>Itinéraire ›</b></a>}
            {c.description && <p className="acc-desc">{c.description}</p>}
            {j.length > 0 && <div><div className="sous">Jours prévus pour toi</div><div className="plan-jours">{j.slice(0, 14).map(x => <span key={x} className={x === auj ? 'auj' : ''}>{court(x)}</span>)}</div></div>}
            {c.date_debut && <div className="sous">Chantier du {dateFr(c.date_debut)}{c.date_fin ? ` au ${dateFr(c.date_fin)}` : ''}</div>}
            <details className="acc-pli"><summary>📅 Planning du chantier</summary><PlanningChantier chantierId={c.id} entrepriseId="" lecture /></details>
            <details className="acc-pli"><summary>🧰 Matériel prévu</summary><MaterielPrevu chantierId={c.id} entrepriseId="" lecture /></details>
            {mesDocs.length > 0 && <div><div className="sous">Plans et documents</div>
              {mesDocs.map(d => <div key={d.id} className="acc-doc"><button className="lien" onClick={() => ouvrirDocument(d.chemin)}>📎 {d.nom}</button><button className="lien" onClick={() => telechargerDocument(d.chemin, d.nom)}>⬇️</button></div>)}</div>}
          </div>}
        </div>
      })}
    </div>
  </>
}
