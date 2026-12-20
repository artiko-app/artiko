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
