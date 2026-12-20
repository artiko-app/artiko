// Téléchargement de fichiers générés dans le navigateur (CSV Excel, FEC).
export function telecharger(nom: string, contenu: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\ufeff' + contenu], { type: mime })   // BOM : Excel lit bien les accents
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
const nettoyer = (v: unknown) => String(v ?? '').replace(/[\r\n\t;]+/g, ' ')
export const csv = (lignes: unknown[][]) => lignes.map(l => l.map(nettoyer).join(';')).join('\r\n')
export const tsv = (lignes: unknown[][]) => lignes.map(l => l.map(v => String(v ?? '').replace(/[\r\n\t]+/g, ' ')).join('\t')).join('\r\n')
export const montant = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
export const decimal = (n: number) => n.toFixed(2).replace('.', ',')
export const aaaammjj = (d: string) => d.slice(0, 10).replaceAll('-', '')

/** Téléchargement d'un fichier binaire (PDF) ou XML sans BOM. */
export function telechargerBrut(nom: string, octets: Uint8Array | string, mime: string) {
  const blob = new Blob([octets as BlobPart], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
