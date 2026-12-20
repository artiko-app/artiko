import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import MeteoChantiers from '../components/MeteoChantiers'
import Demarrage from '../components/Demarrage'

export default function Dashboard() {
  const { entreprise, peut } = useSession()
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
    <div className="kpis">{([
      ['/chantiers', k.chantiers, 'chantiers en cours', '1504307651254-35680f356dfd'],
      ['/clients', k.clients, 'clients', '1556761175-5973dc0f32e7'],
      ['/devis', k.devis, 'devis en attente de réponse', '1554224155-6726b3ff858f'],
      ['/materiel', k.materiel, 'demandes de matériel', '1530124566582-a618bc2615dc'],
    ] as const).filter(([to]) => peut(to === '/chantiers' ? 'chantiers' : to === '/materiel' ? 'materiel' : 'devis')).map(([to, n, nom, photo]) =>
      <Link key={to} to={to} className="kpi kpi-photo" style={{ ['--photo' as string]: `url(https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=600&q=60)` }}>
        <b>{n}</b>{nom}</Link>)}
    </div>
    <Demarrage />
    <MeteoChantiers />
  </>
}
