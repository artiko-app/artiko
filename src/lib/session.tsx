import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Droit, Entreprise, Membre } from './types'

interface Ctx {
  session: Session | null
  chargement: boolean
  membre: Membre | null
  entreprise: Entreprise | null
  estPatron: boolean   // espace de gestion : le patron ou un assistant
  estProprio: boolean  // le patron lui-même
  peut: (droit: Droit) => boolean
  recharger: () => Promise<void>
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useSession = () => useContext(C)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [chargement, setChargement] = useState(true)
  const [membre, setMembre] = useState<Membre | null>(null)
  const [entreprise, setEntreprise] = useState<Entreprise | null>(null)

  const charger = useCallback(async (s: Session | null) => {
    if (!s) { setMembre(null); setEntreprise(null); setChargement(false); return }
    const { data: m } = await supabase.from('membres').select('*').eq('user_id', s.user.id).eq('actif', true).limit(1).maybeSingle()
    setMembre(m as Membre | null)
    if (m) {
      const { data: e } = await supabase.from('entreprises').select('id, nom').eq('id', m.entreprise_id).single()
      setEntreprise(e as Entreprise)
    } else setEntreprise(null)
    setChargement(false)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); charger(data.session) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); charger(s) })
    return () => sub.subscription.unsubscribe()
  }, [charger])

  return (
    <C.Provider value={{ session, chargement, membre, entreprise, estPatron: membre?.role === 'patron' || membre?.role === 'assistant', estProprio: membre?.role === 'patron',
      peut: (d: Droit) => membre?.role === 'patron' || (membre?.role === 'assistant' && (membre.droits ?? []).includes(d)),
      recharger: () => charger(session) }}>
      {children}
    </C.Provider>
  )
}
