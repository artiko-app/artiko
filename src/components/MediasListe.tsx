import { useEffect, useState } from 'react'
import { estVideo, urlImage } from '../lib/photos'

/** Vignettes de photos et vidéos à partir de leurs chemins. Les vidéos se lisent sur place. */
export default function MediasListe({ chemins }: { chemins: string[] }) {
  const [urls, setUrls] = useState<Record<string, string | null>>({}); const [lue, setLue] = useState<string | null>(null)
  useEffect(() => { (async () => { const r: Record<string, string | null> = {}; for (const c of chemins) r[c] = await urlImage(c); setUrls(r) })() }, [chemins.join('|')])
  if (!chemins.length) return null
  return <div className="photos">{chemins.map(c => {
    const url = urls[c]; if (!url) return <span key={c} className="sous">…</span>
    if (estVideo(c)) return lue === c
      ? <video key={c} src={url} controls autoPlay playsInline className="vignette-video" />
      : <button key={c} type="button" className="vignette-video" onClick={() => setLue(c)}><video src={url + '#t=0.5'} preload="metadata" muted playsInline /><i>▶</i></button>
    return <a key={c} href={url} target="_blank" rel="noreferrer"><img src={url} alt="Matériel" loading="lazy" /></a>
  })}</div>
}
