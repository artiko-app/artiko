import type { Plan } from './types'
// Valeurs de secours : la source de vérité est la table `plans` (migration SQL).
export const PALIERS_PAR_DEFAUT: Plan[] = [
  { code: 'palier_1', nom: '1 à 5 salariés', min_salaries: 1, max_salaries: 5, prix_mensuel_cents: 1900, prix_annuel_cents: 19000, ordre: 1 },
  { code: 'palier_2', nom: '6 à 20 salariés', min_salaries: 6, max_salaries: 20, prix_mensuel_cents: 3900, prix_annuel_cents: 39000, ordre: 2 },
  { code: 'palier_3', nom: '21 à 50 salariés', min_salaries: 21, max_salaries: 50, prix_mensuel_cents: 6900, prix_annuel_cents: 69000, ordre: 3 },
]
export const prixEntier = (cents: number) => `${Math.round(cents / 100)}€`
