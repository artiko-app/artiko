import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'

export default function Dashboard() {
  const { entreprise } = useSession()
  const [k, setK] = useState({ chantiers: 0, clients: 0, devis: 0, materiel: 0 })
  const [notifs, setNotifs] = useState<{ id: string; titre: string; corps: string | null; lue: boolean }[]>([])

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
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(10)
    setNotifs(data ?? [])
  }
  useEffect(() => { charger() }, [])

  async function lue(id: string) { await supabase.from('notifications').update({ lue: true }).eq('id', id); charger() }

  return <>
    <h1>Tableau de bord — {entreprise?.nom}</h1>
    <div className="kpis">
      <div className="kpi"><b>{k.chantiers}</b>chantiers en cours</div>
      <div className="kpi"><b>{k.clients}</b>clients</div>
      <div className="kpi"><b>{k.devis}</b>devis en attente de réponse</div>
      <div className="kpi"><b>{k.materiel}</b>demandes de matériel</div>
    </div>
    <h2>Notifications</h2>
    {notifs.length === 0 && <p className="sous">Rien de nouveau.</p>}
    {notifs.map(n => <div key={n.id} className={'ligne' + (n.lue ? ' lue' : '')}>
      <div><b>{n.titre}</b><div className="sous">{n.corps}</div></div>
      {!n.lue && <button onClick={() => lue(n.id)}>Marquer comme lue</button>}
    </div>)}
  </>
}
