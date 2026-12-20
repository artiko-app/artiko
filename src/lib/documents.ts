import type { Ligne } from './types'

export const MENTION_TVA_REDUITE = 'TVA au taux réduit : travaux réalisés dans un local à usage d\'habitation achevé depuis plus de deux ans, le client atteste que les conditions d\'application du taux réduit sont remplies.'
export const MENTION_AUTOLIQUIDATION = 'Autoliquidation : TVA due par le preneur assujetti (article 283, 2 nonies du CGI).'
export const MENTION_FRANCHISE = 'TVA non applicable, article 293 B du CGI.'
export const NATURES: Record<string, string> = { standard: 'Standard', acompte: 'Facture d\'acompte', situation: 'Facture de situation', solde: 'Facture de solde' }
export const TYPES: Record<string, string> = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' }

export function calcul(lignes: Pick<Ligne, 'quantite' | 'prix_unitaire_cents' | 'tva_taux'>[]) {
  // TVA calculée par taux sur la somme des bases (règle de la norme EN 16931), identique à la fonction SQL document_totaux
  const parTaux: Record<string, { base: number; tva: number }> = {}
  let ht = 0
  for (const l of lignes) {
    const t = Math.round(l.quantite * l.prix_unitaire_cents)
    ht += t; (parTaux[String(l.tva_taux)] ??= { base: 0, tva: 0 }).base += t
  }
  let tva = 0
  for (const [k, e] of Object.entries(parTaux)) { e.tva = Math.round(e.base * Number(k) / 100); tva += e.tva }
  return { ht, tva, ttc: ht + tva, parTaux }
}
export const signe = (type: string) => (type === 'avoir' ? -1 : 1)
export const libelleDoc = (d: { type: string; numero: string | null }) => `${TYPES[d.type] ?? d.type} ${d.numero ?? '(brouillon)'}`
