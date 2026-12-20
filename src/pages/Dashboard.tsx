import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import MeteoChantiers from '../components/MeteoChantiers'

export default function Dashboard() {
  const { entreprise } = useSession()
  const [k, setK] = useState({ chantiers: 0, clients: 0, devis: 0, materiel: 0 })

  async function charger() {
    const compte = async (t: string, f?: (q: any) => any) => {
      let q = supabase.from(t).select('id', { count: 'exact', head: true }); if (f) q = f(q)
      return (await q).count ?? 0
    }
    setK({
      chantiers: await compte('chantiers', q => q.eq('statut', 'en_cours')),
      clients: await compte('clients'),
      devis: await compte('documents', q => q.eq('type', 'devis').eq('statut', 'envoye')),
      materiel: await compte('materiel_signalements', q => q.eq('traite', false)),
    })
  }
  useEffect(() => { charger() }, [])

  return <>
    <h1>Tableau de bord — {entreprise?.nom}</h1>
    <div className="kpis">
      <div className="kpi"><b>{k.chantiers}</b>chantiers en cours</div>
      <div className="kpi"><b>{k.clients}</b>clients</div>
      <div className="kpi"><b>{k.devis}</b>devis en attente de réponse</div>
      <div className="kpi"><b>{k.materiel}</b>demandes de matériel</div>
    </div>
    <MeteoChantiers />
  </>
}
