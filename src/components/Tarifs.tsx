import { useState } from 'react'
import type { Plan } from '../lib/types'
import { prixEntier } from '../lib/tarifs'

export default function Tarifs({ plans, actuel, onChoisir }: { plans: Plan[]; actuel?: string; onChoisir?: (p: Plan, annuel: boolean) => void }) {
  const [annuel, setAnnuel] = useState(false)
  return (
    <div className="tarifs">
      <div className="bascule" role="group" aria-label="Périodicité">
        <button className={!annuel ? 'on' : ''} onClick={() => setAnnuel(false)}>Mensuel</button>
        <button className={annuel ? 'on' : ''} onClick={() => setAnnuel(true)}>Annuel <small>-16%</small></button>
      </div>
      <div className="paliers">
        {plans.map(p => (
          <div className={'palier' + (actuel === p.code ? ' actuel' : '')} key={p.code}>
            <span>{p.nom}</span>
            <span><b>{prixEntier(annuel ? p.prix_annuel_cents : p.prix_mensuel_cents)}</b> <small>{annuel ? '/an' : '/mois'} TTC</small>
              {onChoisir && <button className="choisir" onClick={() => onChoisir(p, annuel)}>{actuel === p.code ? 'Palier actuel' : 'Choisir'}</button>}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
