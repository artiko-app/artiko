import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'
import { ouvrirDocument, telechargerDocument } from '../lib/fichiers'

interface Ch { id: string; nom: string; adresse: string | null; ville: string | null; description: string | null }
interface Doc { id: string; nom: string; chemin: string; chantier_id: string }

export default function Planning() {
  const [chantiers, setChantiers] = useState<Ch[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [jours, setJours] = useState<{ id: string; jour: string; chantier_id: string }[]>([])
  useEffect(() => { (async () => {
    setChantiers(((await supabase.from('chantiers').select('id, nom, adresse, ville, description')).data ?? []) as Ch[])
    setDocs(((await supabase.from('chantier_documents').select('*')).data ?? []) as Doc[])
    setJours((await supabase.from('planning').select('id, jour, chantier_id').gte('jour', new Date().toISOString().slice(0, 10)).order('jour').limit(14)).data ?? [])
  })() }, [])

  return <>
    <h1>Mon planning</h1>
    <h2>Prochains jours</h2>
    {jours.length === 0 && <p className="sous">Aucun jour planifié pour le moment.</p>}
    {jours.map(j => <div className="ligne" key={j.id}><b>{dateFr(j.jour)}</b><span>{chantiers.find(c => c.id === j.chantier_id)?.nom}</span></div>)}
    <h2>Mes chantiers</h2>
    {chantiers.map(c => <div className="bloc" key={c.id}>
      <b>{c.nom}</b><div className="sous">{[c.adresse, c.ville].filter(Boolean).join(', ')}</div>
      {c.description && <p>{c.description}</p>}
      {docs.filter(d => d.chantier_id === c.id).map(d => <span key={d.id} className="doc-ligne"><button className="lien" onClick={() => ouvrirDocument(d.chemin)}>📎 {d.nom}</button> <button className="lien" onClick={() => telechargerDocument(d.chemin, d.nom)}>⬇️ Télécharger</button></span>)}
    </div>)}
  </>
}
