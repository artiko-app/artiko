import { useState } from 'react'
import { iso } from '../lib/format'

/** Mini-calendrier : on touche les jours un par un pour les sélectionner (ou les désélectionner). */
export default function CalendrierJours({ valeur, onChange }: { valeur: string[]; onChange: (jours: string[]) => void }) {
  const [mois, setMois] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d })
  const aujourdhui = iso(new Date())
  const decalage = (mois.getDay() + 6) % 7
  const nb = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate()
  const cases: (string | null)[] = [...Array(decalage).fill(null), ...Array.from({ length: nb }, (_, i) => iso(new Date(mois.getFullYear(), mois.getMonth(), i + 1)))]
  const bascule = (j: string) => onChange(valeur.includes(j) ? valeur.filter(x => x !== j) : [...valeur, j].sort())
  const aller = (n: number) => setMois(new Date(mois.getFullYear(), mois.getMonth() + n, 1))
  return <div className="cal-jours pleine">
    <div className="cal-tete">
      <button type="button" aria-label="Mois précédent" onClick={() => aller(-1)}>◀</button>
      <b>{mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</b>
      <button type="button" aria-label="Mois suivant" onClick={() => aller(1)}>▶</button>
    </div>
    <div className="cal-grille">
      {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => <span key={i} className="cal-lettre">{l}</span>)}
      {cases.map((j, i) => j === null ? <span key={i} />
        : <button type="button" key={j} aria-pressed={valeur.includes(j)}
            className={'cal-jour' + (valeur.includes(j) ? ' choisi' : '') + (j === aujourdhui ? ' auj' : '')}
            onClick={() => bascule(j)}>{Number(j.slice(8))}</button>)}
    </div>
  </div>
}

/** Regroupe des jours en périodes de jours qui se suivent. */
export function periodes(jours: string[]): { debut: string; fin: string }[] {
  const res: { debut: string; fin: string }[] = []
  for (const j of [...jours].sort()) {
    const dernier = res[res.length - 1]
    if (dernier) { const suivant = new Date(dernier.fin + 'T00:00:00'); suivant.setDate(suivant.getDate() + 1); if (iso(suivant) === j) { dernier.fin = j; continue } }
    res.push({ debut: j, fin: j })
  }
  return res
}
