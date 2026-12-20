import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dateFr } from '../lib/format'
import { envoyerMedia, estVideo, urlImage } from '../lib/photos'

interface P { id: string; chemin: string; legende: string | null; created_at: string; membres?: { prenom: string } | null }

/** Photos et vidéos d'un chantier (vignettes). Les vidéos se lisent sur place. */
export default function Photos({ chantierId, entrepriseId, membreId, ajout, onChange }: { chantierId: string; entrepriseId: string; membreId?: string; ajout: boolean; onChange?: () => void }) {
  const [liste, setListe] = useState<(P & { url: string | null })[]>([])
  const [msg, setMsg] = useState(''); const [occupe, setOccupe] = useState(false); const [lue, setLue] = useState<string | null>(null)
  async function charger() {
    const { data } = await supabase.from('chantier_photos').select('*, membres(prenom)').eq('chantier_id', chantierId).order('created_at', { ascending: false }).limit(30)
    setListe(await Promise.all(((data ?? []) as P[]).map(async p => ({ ...p, url: await urlImage(p.chemin) }))))
  }
  useEffect(() => { charger() }, [chantierId])
  async function choisir(fichiers: FileList | null) {
    if (!fichiers?.length) return; setOccupe(true); setMsg('')
    try {
      for (const f of Array.from(fichiers)) {
        const chemin = await envoyerMedia(f, entrepriseId, chantierId)
        const { error } = await supabase.from('chantier_photos').insert({ entreprise_id: entrepriseId, chantier_id: chantierId, membre_id: membreId, chemin })
        if (error) throw new Error(error.message)
      }
      charger(); onChange?.()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Envoi impossible') } finally { setOccupe(false) }
  }
  return <div>
    {ajout && <label className="bouton-fichier">{occupe ? 'Envoi…' : '📷 Ajouter photos ou vidéos'}
      <input type="file" accept="image/*,video/*" multiple hidden disabled={occupe} onChange={e => { choisir(e.target.files); e.target.value = '' }} /></label>}
    <span className="sous"> Vidéos : 50 Mo max.</span>
    {msg && <p className="alerte">{msg}</p>}
    {liste.length === 0 && <p className="sous">Aucune photo ni vidéo.</p>}
    <div className="photos">{liste.map(p => {
      const legende = `${p.membres?.prenom ?? ''} · ${dateFr(p.created_at)}`
      if (!p.url) return <span key={p.id}>?</span>
      if (estVideo(p.chemin)) return lue === p.id
        ? <video key={p.id} src={p.url} controls autoPlay playsInline className="vignette-video" />
        : <button key={p.id} className="vignette-video" title={legende} onClick={() => setLue(p.id)}><video src={p.url + '#t=0.5'} preload="metadata" muted playsInline /><i>▶</i></button>
      return <a key={p.id} href={p.url} target="_blank" rel="noreferrer" title={legende}><img src={p.url} alt="Photo de chantier" loading="lazy" /></a>
    })}</div>
  </div>
}
