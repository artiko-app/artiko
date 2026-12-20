import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { creerClientDemo } from './demo'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// VITE_DEMO=1 : version de démonstration, données enregistrées dans le navigateur (aucun serveur).
export const modeDemo = import.meta.env.VITE_DEMO === '1'
export const configOk = modeDemo || Boolean(url && key)
export const supabase: SupabaseClient = modeDemo
  ? (creerClientDemo() as unknown as SupabaseClient)
  : createClient(url ?? 'http://localhost', key ?? 'missing')
