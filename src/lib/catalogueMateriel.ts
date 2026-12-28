// Catalogue du matériel à prévoir sur un chantier, rangé par métier.
// Chaque modèle a des champs propres (longueur, taille, nombre de plateaux…). Le patron peut aussi ajouter une ligne libre.
export interface Champ { cle: string; label: string; unite?: string; options?: string[] }
export interface Modele { id: string; categorie: string; label: string; aide?: string; unite: string; champs: Champ[] }

export const METIERS = ['Échafaudage', 'Couverture / charpente', 'Maçonnerie', 'Placo / plâtrerie', 'Terrassement / engins', 'Autre'] as const

const jours: Champ = { cle: 'jours', label: 'Durée prévue', unite: 'jours' }

export const MODELES: Modele[] = [
  // ───── Échafaudage
  { id: 'echaf_pied', categorie: 'Échafaudage', label: 'Échafaudage de pied', unite: 'ensemble',
    aide: 'Monté depuis le sol : les pieds (montants) reposent par terre.',
    champs: [{ cle: 'longueur', label: 'Longueur', unite: 'm linéaires' }, { cle: 'hauteur', label: 'Hauteur', unite: 'm' }, { cle: 'plateaux', label: 'Plateaux', unite: 'nombre' }, { cle: 'pieds', label: 'Pieds / montants', unite: 'nombre' }, jours] },
  { id: 'echaf_accroche', categorie: 'Échafaudage', label: 'Échafaudage à accroche (sur consoles ou suspendu)', unite: 'ensemble',
    aide: 'Pas de pieds au sol : il s’accroche à la façade ou au toit avec des consoles, des crochets, ou il est suspendu.',
    champs: [{ cle: 'longueur', label: 'Longueur', unite: 'm linéaires' }, { cle: 'plateaux', label: 'Plateaux', unite: 'nombre' }, { cle: 'consoles', label: 'Consoles / crochets', unite: 'nombre' }, jours] },
  { id: 'echaf_roulant', categorie: 'Échafaudage', label: 'Échafaudage roulant', unite: 'pièce',
    aide: 'Sur roulettes, pour l’intérieur ou les petites zones.',
    champs: [{ cle: 'hauteur', label: 'Hauteur de la plateforme', unite: 'm' }, jours] },
  { id: 'garde_corps', categorie: 'Échafaudage', label: 'Garde-corps / protection de rive', unite: 'm linéaires', champs: [jours] },

  // ───── Couverture / charpente
  { id: 'nacelle', categorie: 'Couverture / charpente', label: 'Nacelle / plateforme élévatrice', unite: 'pièce',
    champs: [{ cle: 'type', label: 'Type', options: ['Ciseaux', 'Télescopique', 'Articulée', 'Sur camion'] }, { cle: 'hauteur', label: 'Hauteur de travail', unite: 'm' }, jours] },
  { id: 'monte_mat', categorie: 'Couverture / charpente', label: 'Monte-matériaux / élévateur à tuiles', unite: 'pièce', champs: [{ cle: 'hauteur', label: 'Hauteur', unite: 'm' }, jours] },
  { id: 'grue', categorie: 'Couverture / charpente', label: 'Grue / camion-grue', unite: 'pièce', champs: [{ cle: 'capacite', label: 'Capacité', unite: 'tonnes' }, jours] },
  { id: 'ligne_vie', categorie: 'Couverture / charpente', label: 'Ligne de vie / harnais', unite: 'nombre', champs: [] },
  { id: 'filet', categorie: 'Couverture / charpente', label: 'Filet de sécurité', unite: 'm²', champs: [] },
  { id: 'bache', categorie: 'Couverture / charpente', label: 'Bâche / protection de toiture', unite: 'm²', champs: [] },

  // ───── Maçonnerie
  { id: 'betonniere', categorie: 'Maçonnerie', label: 'Bétonnière', unite: 'pièce', champs: [{ cle: 'taille', label: 'Capacité', options: ['140 L', '160 L', '250 L', '350 L'] }, jours] },
  { id: 'toupie', categorie: 'Maçonnerie', label: 'Béton prêt à l’emploi (toupie)', unite: 'm³', champs: [{ cle: 'classe', label: 'Classe de béton (ex. C25/30)' }] },
  { id: 'etais', categorie: 'Maçonnerie', label: 'Étais / étaiement', unite: 'nombre', champs: [{ cle: 'hauteur', label: 'Hauteur', unite: 'm' }, jours] },
  { id: 'banches', categorie: 'Maçonnerie', label: 'Banches / coffrages', unite: 'm²', champs: [jours] },
  { id: 'benne', categorie: 'Maçonnerie', label: 'Benne à gravats', unite: 'pièce', champs: [{ cle: 'volume', label: 'Volume', options: ['3 m³', '8 m³', '10 m³', '15 m³', '30 m³'] }] },
  { id: 'dumper', categorie: 'Maçonnerie', label: 'Mini-dumper / brouette motorisée', unite: 'pièce', champs: [jours] },

  // ───── Placo / plâtrerie
  { id: 'plaques', categorie: 'Placo / plâtrerie', label: 'Plaques de plâtre', unite: 'plaques', champs: [{ cle: 'type', label: 'Type', options: ['BA13 standard', 'BA13 hydro', 'BA13 feu', 'BA18', 'Phonique'] }, { cle: 'format', label: 'Format (ex. 1,20 × 2,50 m)' }] },
  { id: 'rails', categorie: 'Placo / plâtrerie', label: 'Rails et montants', unite: 'm linéaires', champs: [{ cle: 'largeur', label: 'Largeur d’ossature', options: ['48 mm', '70 mm', '90 mm'] }] },
  { id: 'leve_plaque', categorie: 'Placo / plâtrerie', label: 'Lève-plaque', unite: 'pièce', champs: [jours] },
  { id: 'echaf_roulant_p', categorie: 'Placo / plâtrerie', label: 'Échafaudage roulant', unite: 'pièce', champs: [{ cle: 'hauteur', label: 'Hauteur de la plateforme', unite: 'm' }, jours] },
  { id: 'ponceuse', categorie: 'Placo / plâtrerie', label: 'Ponceuse à bras (girafe) + aspirateur', unite: 'pièce', champs: [jours] },

  // ───── Terrassement / engins
  { id: 'mini_pelle', categorie: 'Terrassement / engins', label: 'Mini-pelle', unite: 'pièce', champs: [{ cle: 'taille', label: 'Taille', options: ['1 à 2 t', '3 à 5 t', '6 à 8 t'] }, { cle: 'godets', label: 'Godets (ex. 30 cm, 60 cm, curage)' }, jours] },
  { id: 'pelle', categorie: 'Terrassement / engins', label: 'Pelle sur chenilles', unite: 'pièce', champs: [{ cle: 'taille', label: 'Taille', options: ['8 à 15 t', '16 à 25 t', 'Plus de 25 t'] }, jours] },
  { id: 'pelle_pneus', categorie: 'Terrassement / engins', label: 'Pelleteuse sur pneus', unite: 'pièce', champs: [{ cle: 'taille', label: 'Taille', options: ['Moins de 10 t', '10 à 15 t', 'Plus de 15 t'] }, jours] },
  { id: 'tractopelle', categorie: 'Terrassement / engins', label: 'Tractopelle', unite: 'pièce', champs: [jours] },
  { id: 'chargeuse', categorie: 'Terrassement / engins', label: 'Chargeuse / chargeur', unite: 'pièce', champs: [jours] },
  { id: 'camion_benne', categorie: 'Terrassement / engins', label: 'Camion benne', unite: 'pièce', champs: [{ cle: 'taille', label: 'Charge', options: ['Moins de 10 t', '19 t', '26 t', '32 t'] }, jours] },
  { id: 'compacteur', categorie: 'Terrassement / engins', label: 'Compacteur / plaque vibrante', unite: 'pièce', champs: [jours] },
  { id: 'porte_char', categorie: 'Terrassement / engins', label: 'Transport d’engin (porte-char)', unite: 'trajets', champs: [] },
]

export interface LigneMateriel { id: string; categorie: string; designation: string; quantite: number; unite: string | null; details: Record<string, string | number>; note: string | null; date_debut?: string | null; date_fin?: string | null }

/** Résumé lisible d'une ligne : « 40 m linéaires · 24 plateaux · 30 pieds ». */
export function resume(l: LigneMateriel): string {
  const m = MODELES.find(x => x.label === l.designation)
  const parts: string[] = []
  for (const c of m?.champs ?? []) {
    const v = l.details?.[c.cle]
    if (v === undefined || v === null || v === '') continue
    if (c.options || !c.unite) parts.push(String(v))
    else if (c.unite === 'nombre') parts.push(`${v} ${c.label.toLowerCase()}`)
    else if (c.cle === 'hauteur') parts.push(`${v} m de haut`)
    else parts.push(`${v} ${c.unite}`)
  }
  if (l.note) parts.push(l.note)
  return parts.join(' · ')
}
const fmt = (n: number) => String(n).replace('.', ',')
/** Quantité affichée : « 2 pièces », « 40 m linéaires », « 1 ensemble ». */
export const quantiteTexte = (l: LigneMateriel) => `${fmt(Number(l.quantite))} ${l.unite ?? ''}`.trim()

/** Pictogramme affiché quand il n'y a pas encore de photo. */
export const ICONES: Record<string, string> = {
  echaf_pied: '🏗️', echaf_accroche: '🏗️', echaf_roulant: '🪜', garde_corps: '🚧',
  nacelle: '🚒', monte_mat: '🏗️', grue: '🏗️', ligne_vie: '🪢', filet: '🕸️', bache: '🟦',
  betonniere: '🧱', toupie: '🚛', etais: '🪵', banches: '🧱', benne: '🗑️', dumper: '🚜',
  plaques: '⬜', rails: '📏', leve_plaque: '🏗️', echaf_roulant_p: '🪜', ponceuse: '🧰',
  mini_pelle: '🚜', pelle: '🚜', pelle_pneus: '🚜', tractopelle: '🚜', chargeuse: '🚜', camion_benne: '🚚', compacteur: '🛞', porte_char: '🚛',
}
/** Identifiants qui ont une vraie photo dans public/materiel/<id>.jpg (à compléter au fur et à mesure). */
export const AVEC_PHOTO = new Set<string>(['echaf_pied', 'echaf_roulant', 'echaf_roulant_p', 'nacelle', 'toupie', 'pelle_pneus', 'tractopelle', 'camion_benne', 'chargeuse', 'compacteur', 'dumper'])

const jourCourt = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
/** « lun. 4 janv. » ou « du lun. 4 janv. au mer. 6 janv. » ; vide si pas de date. */
export function periodeTexte(l: { date_debut?: string | null; date_fin?: string | null }): string {
  if (!l.date_debut) return ''
  if (!l.date_fin || l.date_fin === l.date_debut) return jourCourt(l.date_debut)
  return `du ${jourCourt(l.date_debut)} au ${jourCourt(l.date_fin)}`
}
