import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'
import { PALIERS_PAR_DEFAUT } from '../lib/tarifs'
import Tarifs from '../components/Tarifs'
import type { Abonnement, Plan } from '../lib/types'

export default function AbonnementPage() {
  const [plans, setPlans] = useState<Plan[]>(PALIERS_PAR_DEFAUT)
  const [abo, setAbo] = useState<Abonnement | null>(null)
  const [nb, setNb] = useState(0)
  useEffect(() => { (async () => {
    const { data } = await supabase.from('plans').select('*').eq('actif', true).order('ordre')
    if (data?.length) setPlans(data as Plan[])
    setAbo((await supabase.from('abonnements').select('*').maybeSingle()).data as Abonnement | null)
    setNb((await supabase.from('membres').select('id', { count: 'exact', head: true }).eq('role', 'salarie').eq('actif', true)).count ?? 0)
  })() }, [])

  const courant = plans.find(p => p.code === abo?.plan_code)
  return <>
    <h1>Abonnement</h1>
    {abo && <p className="sous">Statut : <b>{abo.statut}</b>{abo.statut === 'essai' && ` — fin de l'essai gratuit le ${dateFr(abo.essai_fin)}`}.
      {courant && <> Vous avez <b>{nb}</b> salarié(s) : palier <b>{courant.nom}</b>.</>}</p>}
    <p className="sous">Toutes les fonctionnalités sont dans tous les paliers. Le palier change tout seul selon votre nombre de salariés.</p>
    <Tarifs plans={plans} actuel={abo?.plan_code} />
    <p className="sous">Pendant l’essai gratuit, rien n’est débité. Le paiement en ligne sera proposé avant la fin de l’essai.</p>
  </>
}
