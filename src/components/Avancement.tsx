import { useEffect, useState } from 'react'
import { notifier } from '../lib/push'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'

interface A { id: string; membre_id: string; pourcentage: number; commentaire: string | null; created_at: string }
interface M { id: string; prenom: string; nom: string }

/** Où en est le chantier : le salarié affecté met à jour (saisie), le patron voit le dernier état et l'historique. */
export default function Avancement({ chantierId, entrepriseId, membreId, saisie }: { chantierId: string; entrepriseId: string; membreId?: string; saisie?: boolean }) {
  const [liste, setListe] = useState<A[]>([]); const [noms, setNoms] = useState<Record<string, string>>({})
  const [pct, setPct] = useState(0); const [com, setCom] = useState(''); const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false)
  async function charger() {
    const l = ((await supabase.from('chantier_avancement').select('*').eq('chantier_id', chantierId).order('created_at', { ascending: false })).data ?? []) as A[]
    setListe(l); if (l[0]) setPct(l[0].pourcentage)
    const ms = ((await supabase.from('membres').select('id, prenom, nom')).data ?? []) as M[]
    setNoms(Object.fromEntries(ms.map(m => [m.id, `${m.prenom} ${m.nom}`])))
  }
  useEffect(() => { charger() }, [chantierId])
  async function enregistrer() {
    setMsg('')
    const { error } = await supabase.from('chantier_avancement').insert({ entreprise_id: entrepriseId, chantier_id: chantierId, membre_id: membreId, pourcentage: pct, commentaire: com.trim() || null })
    if (error) { setMsg(error.message); return }
    notifier('avancement', { chantier_id: chantierId })
    setCom(''); setOk(true); setTimeout(() => setOk(false), 4000); charger()
  }
  const der = liste[0]
  return <div>
    <div className="barre"><div style={{ width: (der?.pourcentage ?? 0) + '%' }} /></div>
    <div className="sous">{der ? <><b>{der.pourcentage} %</b> · {noms[der.membre_id] ?? ''} le {dateFr(der.created_at)}{der.commentaire ? ' — ' + der.commentaire : ''}</> : 'Pas encore d\'avancement indiqué.'}</div>
    {saisie && <div style={{ marginTop: 10 }}>
      <label>Où tu en es : <b>{pct} %</b>
        <input type="range" min={0} max={100} step={5} value={pct} onChange={e => setPct(Number(e.target.value))} style={{ width: '100%' }} /></label>
      <input placeholder="Ce qui est fait, ce qui reste (facultatif)" value={com} onChange={e => setCom(e.target.value)} style={{ width: '100%', boxSizing: 'border-box' }} />
      <p><button className="primaire" onClick={enregistrer}>Mettre à jour l'avancement</button> {ok && <span className="ok">Envoyé au patron.</span>}</p>
      {msg && <p className="alerte">{msg}</p>}
    </div>}
    {!saisie && liste.length > 1 && <details><summary className="sous">Historique ({liste.length})</summary>
      {liste.slice(1, 8).map(a => <div className="sous" key={a.id}>{dateFr(a.created_at)} · {a.pourcentage} % · {noms[a.membre_id] ?? ''}{a.commentaire ? ' — ' + a.commentaire : ''}</div>)}</details>}
  </div>
}
