import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'
import { envoyerImage, urlImage } from '../lib/photos'

interface P { id: string; chemin: string; legende: string | null; created_at: string; membres?: { prenom: string } | null }

export default function Photos({ chantierId, entrepriseId, membreId, ajout }: { chantierId: string; entrepriseId: string; membreId?: string; ajout: boolean }) {
  const [liste, setListe] = useState<(P & { url: string | null })[]>([])
  const [msg, setMsg] = useState(''); const [occupe, setOccupe] = useState(false)
  async function charger() {
    const { data } = await supabase.from('chantier_photos').select('*, membres(prenom)').eq('chantier_id', chantierId).order('created_at', { ascending: false }).limit(24)
    setListe(await Promise.all(((data ?? []) as P[]).map(async p => ({ ...p, url: await urlImage(p.chemin) }))))
  }
  useEffect(() => { charger() }, [chantierId])
  async function choisir(fichiers: FileList | null) {
    if (!fichiers?.length) return; setOccupe(true); setMsg('')
    try {
      for (const f of Array.from(fichiers)) {
        const chemin = `${entrepriseId}/photos/${chantierId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`
        await envoyerImage(f, chemin)
        const { error } = await supabase.from('chantier_photos').insert({ entreprise_id: entrepriseId, chantier_id: chantierId, membre_id: membreId, chemin })
        if (error) throw new Error(error.message)
      }
      charger()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Envoi impossible') } finally { setOccupe(false) }
  }
  return <div>
    {ajout && <label className="bouton-fichier">{occupe ? 'Envoi…' : '📷 Ajouter des photos'}
      <input type="file" accept="image/*" capture="environment" multiple hidden disabled={occupe} onChange={e => { choisir(e.target.files); e.target.value = '' }} /></label>}
    {msg && <p className="alerte">{msg}</p>}
    {liste.length === 0 && <p className="sous">Aucune photo.</p>}
    <div className="photos">{liste.map(p => <a key={p.id} href={p.url ?? '#'} target="_blank" rel="noreferrer" title={`${p.membres?.prenom ?? ''} · ${dateFr(p.created_at)}`}>
      {p.url ? <img src={p.url} alt="Photo de chantier" loading="lazy" /> : <span>?</span>}</a>)}</div>
  </div>
}
