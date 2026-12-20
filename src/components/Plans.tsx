import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'
import { ouvrirDocument } from '../lib/fichiers'
import { useDialogues } from '../lib/dialogues'


interface D { id: string; nom: string; chemin: string; created_at: string }
const MAX = 25 * 1024 * 1024

/** Plans et documents d'un chantier : le patron les ajoute, les salariés AFFECTÉS au chantier les voient (Ma journée / Mon planning). */
export default function Plans({ chantierId, entrepriseId }: { chantierId: string; entrepriseId: string }) {
  const { confirmer } = useDialogues()
  const [liste, setListe] = useState<D[]>([]); const [msg, setMsg] = useState(''); const [occupe, setOccupe] = useState(false)
  const charger = async () => setListe(((await supabase.from('chantier_documents').select('*').eq('chantier_id', chantierId).order('created_at', { ascending: false })).data ?? []) as D[])
  useEffect(() => { charger() }, [chantierId])

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers?.length) return; setOccupe(true); setMsg('')
    try {
      for (const f of Array.from(fichiers)) {
        if (f.size > MAX) throw new Error(`${f.name} dépasse 25 Mo.`)
        const sur = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_')
        const chemin = `${entrepriseId}/plans/${chantierId}/${Date.now()}-${sur}`
        const up = await supabase.storage.from('documents').upload(chemin, f, { contentType: f.type || 'application/octet-stream' })
        if (up.error) throw new Error(up.error.message)
        const { error } = await supabase.from('chantier_documents').insert({ entreprise_id: entrepriseId, chantier_id: chantierId, nom: f.name, chemin })
        if (error) throw new Error(error.message)
      }
      charger()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Envoi impossible') } finally { setOccupe(false) }
  }
  async function retirer(d: D) {
    if (!await confirmer({ titre: `Retirer « ${d.nom} » ?`, texte: 'Les salariés ne le verront plus.', bouton: 'Retirer', danger: true, double: true })) return
    await supabase.from('chantier_documents').delete().eq('id', d.id); await supabase.storage.from('documents').remove([d.chemin]); charger()
  }
  return <div>
    <label className="bouton-fichier">{occupe ? 'Envoi…' : '📎 Ajouter un plan ou un document'}
      <input type="file" multiple hidden disabled={occupe} accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf,.doc,.docx,.xls,.xlsx" onChange={e => { ajouter(e.target.files); e.target.value = '' }} /></label>
    <span className="sous"> PDF, images, DWG… 25 Mo max. Visible des salariés affectés à ce chantier.</span>
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(d => <div className="ligne" key={d.id}>
      <div><button className="lien" onClick={() => ouvrirDocument(d.chemin)}>📎 {d.nom}</button><div className="sous">ajouté le {dateFr(d.created_at)}</div></div>
      <button className="danger" onClick={() => retirer(d)}>🗑 Retirer</button></div>)}
  </div>
}
