import type { Ligne } from './types'

export const MENTION_TVA_REDUITE = 'TVA au taux réduit : travaux réalisés dans un local à usage d\'habitation achevé depuis plus de deux ans, le client atteste que les conditions d\'application du taux réduit sont remplies.'
export const MENTION_AUTOLIQUIDATION = 'Autoliquidation : TVA due par le preneur assujetti (article 283, 2 nonies du CGI).'
export const MENTION_FRANCHISE = 'TVA non applicable, article 293 B du CGI.'
export const NATURES: Record<string, string> = { standard: 'Standard', acompte: 'Facture d\'acompte', situation: 'Facture de situation', solde: 'Facture de solde' }
export const TYPES: Record<string, string> = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' }

export function calcul(lignes: Pick<Ligne, 'quantite' | 'prix_unitaire_cents' | 'tva_taux'>[]) {
  const parTaux: Record<string, { base: number; tva: number }> = {}
  let ht = 0, tva = 0
  for (const l of lignes) {
    const t = Math.round(l.quantite * l.prix_unitaire_cents), v = Math.round(t * l.tva_taux / 100)
    ht += t; tva += v
    const k = String(l.tva_taux); const e = (parTaux[k] ??= { base: 0, tva: 0 }); e.base += t; e.tva += v
  }
  return { ht, tva, ttc: ht + tva, parTaux }
}
export const signe = (type: string) => (type === 'avoir' ? -1 : 1)
export const libelleDoc = (d: { type: string; numero: string | null }) => `${TYPES[d.type] ?? d.type} ${d.numero ?? '(brouillon)'}`
