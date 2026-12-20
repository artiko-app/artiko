import Photos from '../components/Photos'
import { envoyerMedia, estVideo, urlImage } from '../lib/photos'
import Plans from '../components/Plans'
import Avancement from '../components/Avancement'
import { FormEvent, useEffect, useState } from 'react'
import { notifier } from '../lib/push'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { STATUTS_CHANTIER, dateFr, iso } from '../lib/format'
import type { Chantier, Client, Membre } from '../lib/types'

export default function Chantiers() {
  const { entreprise, membre } = useSession()
  const [liste, setListe] = useState<Chantier[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [equipe, setEquipe] = useState<Membre[]>([])
  const [affectes, setAffectes] = useState<Record<string, string[]>>({})
  const [f, setF] = useState({ nom: '', client_id: '', ville: '', date_debut: '' })
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [nouveau, setNouveau] = useState(false)
  const [couv, setCouv] = useState<Record<string, { chemin: string; url: string | null }>>({})
  const [pct, setPct] = useState<Record<string, number>>({})
  const [occupe, setOccupe] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  async function charger() {
    setListe(((await supabase.from('chantiers').select('*, clients(nom)').order('created_at', { ascending: false })).data ?? []) as Chantier[])
    setClients(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
    setEquipe(((await supabase.from('membres').select('*').eq('role', 'salarie').eq('actif', true)).data ?? []) as Membre[])
    const { data } = await supabase.from('chantier_membres').select('chantier_id, membre_id')
    const m: Record<string, string[]> = {}
    ;(data ?? []).forEach(r => { (m[r.chantier_id] ??= []).push(r.membre_id) })
    setAffectes(m)
    // dernière photo ou vidéo de chaque chantier = la couverture de la carte
    const ph = ((await supabase.from('chantier_photos').select('chantier_id, chemin, created_at').order('created_at', { ascending: false })).data ?? []) as { chantier_id: string; chemin: string }[]
    const premier: Record<string, string> = {}; ph.forEach(x => { premier[x.chantier_id] ??= x.chemin })
    const c: Record<string, { chemin: string; url: string | null }> = {}
    await Promise.all(Object.entries(premier).map(async ([id, chemin]) => { c[id] = { chemin, url: await urlImage(chemin) } }))
    setCouv(c)
    const av = ((await supabase.from('chantier_avancement').select('chantier_id, pourcentage, created_at').order('created_at', { ascending: false })).data ?? []) as { chantier_id: string; pourcentage: number }[]
    const pc: Record<string, number> = {}; av.forEach(x => { pc[x.chantier_id] ??= x.pourcentage }); setPct(pc)
  }
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('chantiers').insert({
      entreprise_id: entreprise!.id, nom: f.nom, ville: f.ville || null,
      client_id: f.client_id || null, date_debut: f.date_debut || null,
    })
    if (error) setMsg(error.message); else { setF({ nom: '', client_id: '', ville: '', date_debut: '' }); setMsg(''); setNouveau(false); charger() }
  }
  async function couverture(id: string, fichiers: FileList | null) {
    if (!fichiers?.length) return; setOccupe(id); setMsg('')
    try {
      for (const fi of Array.from(fichiers)) {
        const chemin = await envoyerMedia(fi, entreprise!.id, id)
        const { error } = await supabase.from('chantier_photos').insert({ entreprise_id: entreprise!.id, chantier_id: id, membre_id: membre?.id, chemin })
        if (error) throw new Error(error.message)
      }
      charger()
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Envoi impossible') } finally { setOccupe(null) }
  }
  async function statut(id: string, s: string) {
    const patch: { statut: string; date_fin?: string } = { statut: s }
    if (s === 'termine') patch.date_fin = iso(new Date())
    await supabase.from('chantiers').update(patch).eq('id', id); charger()
  }
  async function basculer(ch: string, mem: string) {
    if (affectes[ch]?.includes(mem)) await supabase.from('chantier_membres').delete().eq('chantier_id', ch).eq('membre_id', mem)
    else { await supabase.from('chantier_membres').insert({ chantier_id: ch, membre_id: mem }); notifier('affectation', { chantier_id: ch, membre_id: mem }) }
    charger()
  }

  const initiales = (m: Membre) => ((m.prenom?.[0] ?? '') + (m.nom?.[0] ?? '')).toUpperCase()
  return <>
    <div className="entete-page"><h1>Chantiers</h1>
      <button className="primaire" onClick={() => setNouveau(!nouveau)}>{nouveau ? 'Annuler' : '＋ Nouveau chantier'}</button></div>
    {nouveau && <form className="grille" onSubmit={ajouter}>
      <input required autoFocus placeholder="Nom du chantier" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <select value={f.client_id} onChange={e => setF({ ...f, client_id: e.target.value })}>
        <option value="">Client…</option>{clients.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
      </select>
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      <input type="date" value={f.date_debut} onChange={e => setF({ ...f, date_debut: e.target.value })} />
      <button className="primaire">Créer</button>
    </form>}
    {msg && <p className="alerte">{msg}</p>}
    {liste.length === 0 && <p className="sous">Aucun chantier. Clique sur « Nouveau chantier ».</p>}
    <div className="cartes-chantier">
      {liste.map(c => {
        const cv = couv[c.id]; const p = pct[c.id] ?? 0; const equipeC = equipe.filter(m => affectes[c.id]?.includes(m.id))
        return <article className={'carte-ch' + (ouvert === c.id ? ' ouvert' : '')} key={c.id}>
          <div className="couverture">
            {cv?.url ? (estVideo(cv.chemin) ? <video src={cv.url + '#t=0.5'} preload="metadata" muted playsInline /> : <img src={cv.url} alt="" />)
              : <label className="vide">{occupe === c.id ? 'Envoi…' : <><span>📷</span>Ajouter une photo ou une vidéo</>}
                <input type="file" accept="image/*,video/*" hidden onChange={e => { couverture(c.id, e.target.files); e.target.value = '' }} /></label>}
            {cv?.url && estVideo(cv.chemin) && <i className="lecture">▶</i>}
            <span className={'etiquette st-' + c.statut}>{STATUTS_CHANTIER[c.statut] ?? c.statut}</span>
          </div>
          <div className="corps-ch">
            <h3>{c.nom}</h3>
            <div className="sous">{[c.clients?.nom, c.ville].filter(Boolean).join(' · ') || 'Client et ville à compléter'}</div>
            <div className="av-ligne"><div className="barre"><div style={{ width: p + '%' }} /></div><b>{p} %</b></div>
            <div className="pied-ch">
              <div className="avatars">{equipeC.length === 0 ? <span className="sous">Personne affecté</span> : equipeC.map(m => <span key={m.id} title={`${m.prenom} ${m.nom}`}>{initiales(m)}</span>)}</div>
              <button onClick={() => setOuvert(ouvert === c.id ? null : c.id)}>{ouvert === c.id ? 'Fermer' : 'Gérer'}</button>
            </div>
          </div>
          {ouvert === c.id && <div className="detail-ch">
            <section><h4>Statut</h4>
              <select value={c.statut} onChange={e => statut(c.id, e.target.value)}>{Object.entries(STATUTS_CHANTIER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              {c.statut !== 'termine' && <button className="primaire" style={{ marginLeft: 8 }} onClick={() => statut(c.id, 'termine')}>✔ Marquer terminé</button>}
              {c.statut === 'termine' && <button style={{ marginLeft: 8 }} onClick={() => statut(c.id, 'en_cours')}>Rouvrir le chantier</button>}
              {c.date_debut && <span className="sous"> début {dateFr(c.date_debut)}</span>}</section>
            <section><h4>Équipe</h4>
              <div className="puces" style={{ marginTop: 0 }}>{equipe.length === 0 && <span className="sous">Ajoute des salariés dans « Équipe ».</span>}
                {equipe.map(m => <button key={m.id} className={'puce' + (affectes[c.id]?.includes(m.id) ? ' on' : '')} onClick={() => basculer(c.id, m.id)}>{m.prenom} {m.nom}</button>)}</div>
              <div className="sous">Clique pour affecter ou retirer. Seuls les affectés voient le chantier.</div></section>
            <section><h4>Avancement</h4><Avancement chantierId={c.id} entrepriseId={entreprise!.id} /></section>
            <section><h4>Plans et documents</h4><Plans chantierId={c.id} entrepriseId={entreprise!.id} /></section>
            <section className="large"><h4>Photos et vidéos</h4><Photos chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre?.id} ajout onChange={charger} /></section>
          </div>}
        </article>
      })}
    </div>
  </>
}
