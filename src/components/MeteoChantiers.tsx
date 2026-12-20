import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { iconeMeteo, libelleMeteo, localiser, prevision, type Prevision } from '../lib/meteo'

interface Ch { id: string; nom: string; adresse: string | null; code_postal: string | null; ville: string | null; statut: string }
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
const dj = (iso: string) => new Date(iso + 'T12:00:00')
const arrondi = (n: number) => Math.round(n)

export default function MeteoChantiers({ titre = 'Météo des chantiers' }: { titre?: string }) {
  const [chantiers, setChantiers] = useState<Ch[] | null>(null)
  const [choix, setChoix] = useState<string | null>(null)
  const [prev, setPrev] = useState<Prevision | null>(null)
  const [etat, setEtat] = useState<'ok' | 'charge' | 'erreur' | 'sans-lieu'>('charge')
  const [jour, setJour] = useState<string | null>(null)
  const [maj, setMaj] = useState<Date | null>(null)
  const bande = useRef<HTMLDivElement>(null)

  useEffect(() => {
    supabase.from('chantiers').select('id, nom, adresse, code_postal, ville, statut').in('statut', ['en_cours', 'a_planifier', 'en_pause']).limit(30)
      .then(({ data }) => {
        const l = ((data ?? []) as Ch[]).sort((a, b) => Number(b.statut === 'en_cours') - Number(a.statut === 'en_cours') || a.nom.localeCompare(b.nom))
        setChantiers(l); setChoix(c => c ?? l.find(x => x.ville || x.adresse)?.id ?? l[0]?.id ?? null)
      })
  }, [])

  const ch = chantiers?.find(c => c.id === choix) ?? null
  const charger = useCallback(async () => {
    if (!ch) return
    const lieu = await localiser(ch)
    if (!lieu) { setPrev(null); setEtat('sans-lieu'); return }
    try { setPrev(await prevision(lieu)); setEtat('ok'); setMaj(new Date()) } catch { setEtat(e => (prev ? e : 'erreur')) }
  }, [ch?.id, ch?.adresse, ch?.code_postal, ch?.ville]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setEtat('charge'); setPrev(null); setJour(null); charger()
    const t = setInterval(charger, 10 * 60 * 1000)
    const v = () => { if (document.visibilityState === 'visible') charger() }
    document.addEventListener('visibilitychange', v)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) }
  }, [charger])

  const aujourdhui = prev?.maintenant.heure.slice(0, 10) ?? null
  const jourActif = jour ?? aujourdhui
  const heuresDuJour = prev && jourActif ? prev.heures.filter(h => h.t.startsWith(jourActif)) : []
  const heureNow = prev?.maintenant.heure.slice(0, 13) ?? ''
  useEffect(() => {
    if (!bande.current || !prev) return
    const i = heuresDuJour.findIndex(h => h.t.slice(0, 13) === heureNow)
    bande.current.scrollLeft = jourActif === aujourdhui && i > 1 ? (i - 1) * 64 : 0
  }, [jourActif, prev]) // eslint-disable-line react-hooks/exhaustive-deps

  if (chantiers && chantiers.length === 0) return <section className="meteo"><h2>{titre}</h2><p className="sous">Crée un chantier avec son adresse pour voir la météo sur place.</p></section>
  const jMaintenant = prev?.maintenant
  return <section className="meteo">
    <h2>Météo des chantiers</h2>
    {chantiers && chantiers.length > 1 && <div className="meteo-choix">{chantiers.map(c => <button key={c.id} className={'puce' + (c.id === choix ? ' on' : '')} onClick={() => setChoix(c.id)}>{c.nom}</button>)}</div>}
    {ch && <div className="meteo-carte">
      <div className="meteo-lieu">📍 {[ch.ville, ch.code_postal].filter(Boolean).join(' ') || ch.adresse || ch.nom}</div>
      {etat === 'charge' && <p className="sous">Chargement de la météo…</p>}
      {etat === 'sans-lieu' && <p className="sous">Position du chantier introuvable : vérifie son adresse et sa ville.</p>}
      {etat === 'erreur' && <p className="sous">Météo indisponible pour le moment. <button className="lien" onClick={() => { setEtat('charge'); charger() }}>Réessayer</button></p>}
      {prev && jMaintenant && <>
        <div className="meteo-maint">
          <span className="meteo-ico">{iconeMeteo(jMaintenant.code)}</span>
          <div><b>{arrondi(jMaintenant.temp)}°</b><div className="sous">{libelleMeteo(jMaintenant.code)} · ressenti {arrondi(jMaintenant.ressenti)}°</div>
            <div className="sous">💨 {arrondi(jMaintenant.vent)} km/h{jMaintenant.pluie > 0 ? ` · 🌧️ ${jMaintenant.pluie} mm` : ''}</div></div>
        </div>
        <div className="meteo-jours" role="tablist">{prev.jours.map(j => {
          const d = dj(j.jour), actif = j.jour === jourActif
          return <button key={j.jour} role="tab" aria-selected={actif} className={actif ? 'actif' : ''} onClick={() => setJour(j.jour)}>
            <span>{j.jour === aujourdhui ? 'Auj.' : JOURS[d.getDay()]}</span><span className="num">{d.getDate()}</span>
            <i>{iconeMeteo(j.code)}</i><b>{arrondi(j.max)}°</b><span className="min">{arrondi(j.min)}°</span>
            <span className="pl">{j.pluie != null && j.pluie >= 20 ? `💧${j.pluie}%` : ' '}</span></button>
        })}</div>
        <div className="meteo-heures" ref={bande} aria-label="Météo heure par heure">{heuresDuJour.map(h => {
          const now = h.t.slice(0, 13) === heureNow
          return <div key={h.t} className={'meteo-h' + (now ? ' now' : '')}>
            <span>{now ? 'Maint.' : h.t.slice(11, 13) + 'h'}</span><i>{iconeMeteo(h.code)}</i><b>{arrondi(h.temp)}°</b>
            <span className="pl">{h.pluie != null && h.pluie >= 10 ? `💧${h.pluie}%` : ' '}</span><span className="vent">{arrondi(h.vent)}</span></div>
        })}</div>
        <p className="sous meteo-pied">Vent en km/h · 💧 risque de pluie · mis à jour à {maj?.toTimeString().slice(0, 5)} (se rafraîchit seul)</p>
      </>}
    </div>}
  </section>
}
