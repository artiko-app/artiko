import { supabase } from './supabase'

/** Ouvre un document du chantier dans un nouvel onglet (lien valable 5 min). */
export async function ouvrirDocument(chemin: string) {
  const { data } = await supabase.storage.from('documents').createSignedUrl(chemin, 300)
  if (data) window.open(data.signedUrl, '_blank')
}

/** Télécharge un document du chantier sur le téléphone / l'ordinateur, sous son nom d'origine. */
export async function telechargerDocument(chemin: string, nom: string) {
  const { data } = await supabase.storage.from('documents').createSignedUrl(chemin, 300, { download: nom })
  if (!data) return
  const a = document.createElement('a'); a.href = data.signedUrl; a.download = nom; a.rel = 'noreferrer'
  document.body.appendChild(a); a.click(); a.remove()
}
