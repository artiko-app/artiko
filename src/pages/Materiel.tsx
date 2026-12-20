import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr } from '../lib/format'

interface Sig { id: string; description: string; urgent: boolean; traite: boolean; created_at: string; membres?: { prenom: string; nom: string } | null }

export default function Materiel() {
  const { membre, estPatron, entreprise } = useSession()
  const [liste, setListe] = useState<Sig[]>([])
  const [desc, setDesc] = useState(''); const [urgent, setUrgent] = useState(false); const [msg, setMsg] = useState('')
  const charger = async () => setListe(((await supabase.from('materiel_signalements').select('*, membres(prenom, nom)').order('created_at', { ascending: false })).data ?? []) as Sig[])
  useEffect(() => { charger() }, [])

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('materiel_signalements').insert({ entreprise_id: entreprise!.id, membre_id: membre!.id, description: desc, urgent })
    if (error) setMsg(error.message); else { setDesc(''); setUrgent(false); setMsg(''); charger() }
  }
  async function traiter(id: string) { await supabase.from('materiel_signalements').update({ traite: true }).eq('id', id); charger() }

  return <>
    <h1>Matériel manquant</h1>
    {!estPatron && <form className="grille" onSubmit={envoyer}>
      <input required placeholder="Que manque-t-il ?" value={desc} onChange={e => setDesc(e.target.value)} />
      <label className="inline"><input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} /> Urgent</label>
      <button className="primaire">Signaler</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(s => <div className={'ligne' + (s.traite ? ' lue' : '')} key={s.id}>
      <div><b>{s.description}</b> {s.urgent && <span className="pastille rouge">urgent</span>}
        <div className="sous">{s.membres?.prenom} {s.membres?.nom} · {dateFr(s.created_at)}</div></div>
      {estPatron && !s.traite && <button onClick={() => traiter(s.id)}>Marquer traité</button>}
    </div>)}
  </>
}
