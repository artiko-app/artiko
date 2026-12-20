import { supabase } from './supabase'

/** Réduit une photo de téléphone (3 à 6 Mo) à 1600 px max en JPEG avant l'envoi. */
export async function reduireImage(f: File, max = 1600): Promise<Blob> {
  if (!f.type.startsWith('image/')) throw new Error('Ce fichier n\'est pas une image.')
  const bmp = await createImageBitmap(f)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('Image illisible'))), 'image/jpeg', 0.82))
}
export async function envoyerImage(f: File, chemin: string) {
  const blob = await reduireImage(f)
  const { error } = await supabase.storage.from('documents').upload(chemin, blob, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error(error.message)
}
export async function urlImage(chemin: string): Promise<string | null> {
  const { data } = await supabase.storage.from('documents').createSignedUrl(chemin, 600)
  return data?.signedUrl ?? null
}

const EXT_VIDEO = /\.(mp4|mov|m4v|webm)$/i
export const estVideo = (chemin: string) => EXT_VIDEO.test(chemin)
export const MAX_VIDEO = 50 * 1024 * 1024

/** Envoie une photo (réduite) ou une vidéo (telle quelle, 50 Mo max) et renvoie son chemin dans le stockage. */
export async function envoyerMedia(f: File, entrepriseId: string, chantierId: string): Promise<string> {
  return envoyerMediaDans(f, `${entrepriseId}/photos/${chantierId}`)
}
/** Pareil, dans le dossier de son choix (ex. « <entreprise>/materiel »). */
export async function envoyerMediaDans(f: File, dossier: string): Promise<string> {
  const base = `${dossier}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  if (f.type.startsWith('video/')) {
    if (f.size > MAX_VIDEO) throw new Error(`${f.name} dépasse 50 Mo : raccourcis la vidéo.`)
    const ext = (f.name.match(EXT_VIDEO)?.[1] ?? (f.type.includes('quicktime') ? 'mov' : f.type.includes('webm') ? 'webm' : 'mp4')).toLowerCase()
    const chemin = `${base}.${ext}`
    const { error } = await supabase.storage.from('documents').upload(chemin, f, { contentType: f.type || 'video/mp4' })
    if (error) throw new Error(error.message)
    return chemin
  }
  const chemin = `${base}.jpg`; await envoyerImage(f, chemin); return chemin
}
