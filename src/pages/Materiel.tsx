import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { dateFr } from '../lib/format'
import { envoyerMediaDans } from '../lib/photos'
import MediasListe from '../components/MediasListe'

interface Sig { id: string; description: string; urgent: boolean; traite: boolean; medias?: string[] | null; created_at: string; membres?: { prenom: string; nom: string } | null }

export default function Materiel() {
  const { membre, estPatron, entreprise } = useSession()
  const [liste, setListe] = useState<Sig[]>([])
  const [desc, setDesc] = useState(''); const [urgent, setUrgent] = useState(false); const [msg, setMsg] = useState('')
  const [fichiers, setFichiers] = useState<File[]>([]); const [occupe, setOccupe] = useState(false)
  const charger = async () => setListe(((await supabase.from('materiel_signalements').select('*, membres(prenom, nom)').order('created_at', { ascending: false })).data ?? []) as Sig[])
  useEffect(() => { charger() }, [])

  async function envoyer(e: FormEvent) {
    e.preventDefault(); setOccupe(true); setMsg('')
    try {
      const medias: string[] = []
      for (const f of fichiers) medias.push(await envoyerMediaDans(f, `${entreprise!.id}/materiel`))
      const { error } = await supabase.from('materiel_signalements').insert({ entreprise_id: entreprise!.id, membre_id: membre!.id, description: desc, urgent, medias })
      if (error) throw new Error(error.message)
      setDesc(''); setUrgent(false); setFichiers([]); charger()
    } catch (x) { setMsg(x instanceof Error ? x.message : 'Envoi impossible') } finally { setOccupe(false) }
  }
  async function traiter(id: string) { await supabase.from('materiel_signalements').update({ traite: true }).eq('id', id); charger() }

  return <>
    <h1>Matériel manquant</h1>
    {!estPatron && <form className="grille" onSubmit={envoyer}>
      <input required placeholder="Que manque-t-il ?" value={desc} onChange={e => setDesc(e.target.value)} />
      <label className="inline"><input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} /> Urgent</label>
      <div className="pleine">
        <label className="bouton-fichier">📷 Ajouter photos ou vidéos
          <input type="file" accept="image/*,video/*" multiple hidden onChange={e => { setFichiers([...fichiers, ...Array.from(e.target.files ?? [])]); e.target.value = '' }} /></label>
        <span className="sous"> Vidéos : 50 Mo max.</span>
        {fichiers.length > 0 && <div className="choisis">{fichiers.map((f, i) => <span className="pastille" key={i}>{f.type.startsWith('video/') ? '🎬' : '🖼️'} {f.name.length > 18 ? f.name.slice(0, 15) + '…' : f.name} <button type="button" className="lien" aria-label="Retirer" onClick={() => setFichiers(fichiers.filter((_, j) => j !== i))}>✕</button></span>)}</div>}
      </div>
      <button className="primaire" disabled={occupe}>{occupe ? 'Envoi…' : 'Signaler'}</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {liste.map(s => <div className={'ligne' + (s.traite ? ' lue' : '')} key={s.id}>
      <div><b>{s.description}</b> {s.urgent && <span className="pastille rouge">urgent</span>}
        <div className="sous">{s.membres?.prenom} {s.membres?.nom} · {dateFr(s.created_at)}</div>
        <MediasListe chemins={s.medias ?? []} /></div>
      {estPatron && !s.traite && <button onClick={() => traiter(s.id)}>Marquer traité</button>}
    </div>)}
  </>
}
