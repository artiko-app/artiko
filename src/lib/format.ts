export const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
export const duree = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
export const dateFr = (d: string) => new Date(d).toLocaleDateString('fr-FR')
export const lundi = (d = new Date()) => {
  const x = new Date(d); const j = (x.getDay() + 6) % 7; x.setDate(x.getDate() - j); x.setHours(0, 0, 0, 0); return x
}
export const iso = (d: Date) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10) }
export const minutesEntre = (debut: string, fin: string, pause: number) => {
  const [a, b] = debut.split(':').map(Number); const [c, d] = fin.split(':').map(Number)
  return Math.max(0, c * 60 + d - (a * 60 + b) - pause)
}
export function totaux(lignes: { quantite: number; prix_unitaire_cents: number; tva_taux: number }[]) {
  let ht = 0, tva = 0
  for (const l of lignes) { const t = Math.round(l.quantite * l.prix_unitaire_cents); ht += t; tva += Math.round(t * l.tva_taux / 100) }
  return { ht, tva, ttc: ht + tva }
}
export const STATUTS_CHANTIER: Record<string, string> = { a_planifier: 'À planifier', en_cours: 'En cours', en_pause: '⏸ En pause', termine: 'Terminé', annule: 'Annulé' }
