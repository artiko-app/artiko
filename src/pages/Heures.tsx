import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { duree, iso, lundi, minutesEntre } from '../lib/format'
import { urlImage } from '../lib/photos'
import type { HeureJour, Membre } from '../lib/types'
import { useDialogues } from '../lib/dialogues'


const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']

export default function Heures() {
  const { informer } = useDialogues()
  const { membre, estPatron, entreprise } = useSession()
  const [debut, setDebut] = useState(lundi())
  const [lignes, setLignes] = useState<HeureJour[]>([])
  const [equipe, setEquipe] = useState<Membre[]>([])
  const [cible, setCible] = useState<string>(membre!.id)

  const jours = JOURS.map((_, i) => { const d = new Date(debut); d.setDate(d.getDate() + i); return d })

  async function charger() {
    if (estPatron) setEquipe(((await supabase.from('membres').select('*').eq('role', 'salarie').eq('actif', true)).data ?? []) as Membre[])
    const { data } = await supabase.from('heures_jours').select('*').eq('membre_id', cible)
      .gte('jour', iso(jours[0])).lte('jour', iso(jours[4]))
    setLignes((data ?? []) as HeureJour[])
  }
  useEffect(() => { charger() }, [debut, cible])

  const trouve = (d: Date) => lignes.find(l => l.jour === iso(d))
  const total = lignes.reduce((s, l) => s + l.minutes_travaillees, 0)
  const complet = JOURS.every((_, i) => trouve(jours[i]))

  async function enregistrer(d: Date, patch: { debut?: string; fin?: string; pause?: number; repas?: boolean }) {
    const ex = trouve(d)
    const dbt = patch.debut ?? ex?.debut?.slice(0, 5) ?? '08:00'
    const fin = patch.fin ?? ex?.fin?.slice(0, 5) ?? '17:00'
    const pause = patch.pause ?? ex?.pause_minutes ?? 60
    await supabase.from('heures_jours').upsert({
      entreprise_id: entreprise!.id, membre_id: cible, jour: iso(d), debut: dbt, fin, pause_minutes: pause,
      minutes_travaillees: minutesEntre(dbt, fin, pause), repas: patch.repas ?? ex?.repas ?? false,
    }, { onConflict: 'membre_id,jour' })
    charger()
  }
  // Jour non travaillé : une ligne « absent » à 0 h, pour que le patron voie que le jour est traité.
  async function pasTravaille(d: Date, oui: boolean) {
    const ex = trouve(d)
    await supabase.from('heures_jours').upsert({
      entreprise_id: entreprise!.id, membre_id: cible, jour: iso(d), statut_jour: oui ? 'absent' : 'present',
      debut: null, fin: null, pause_minutes: 0, minutes_travaillees: 0, repas: oui ? false : ex?.repas ?? false,
    }, { onConflict: 'membre_id,jour' })
    charger()
  }
  async function valider(l: HeureJour) {
    await supabase.from('heures_jours').update({ validation: l.validation === 'fait' ? 'dec' : 'fait' }).eq('id', l.id); charger()
  }
  async function semaineComplete() {
    await supabase.from('notifications').insert({ entreprise_id: entreprise!.id,
      titre: 'Semaine d\'heures complète', corps: `${membre!.prenom} ${membre!.nom} a rempli sa semaine du ${iso(debut)}.` })
    await informer('✅ Semaine envoyée au patron.')
  }

  return <>
    <h1>{estPatron ? 'Heures des salariés' : 'Mes heures'}</h1>
    {estPatron && <select value={cible} onChange={e => setCible(e.target.value)}>
      <option value={membre!.id}>— Choisir un salarié —</option>
      {equipe.map(m => <option key={m.id} value={m.id}>{m.prenom} {m.nom}</option>)}</select>}
    <div className="nav-sem">
      <button onClick={() => setDebut(new Date(debut.getTime() - 7 * 864e5))}>←</button>
      <b>Semaine du {debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</b>
      <button onClick={() => setDebut(new Date(debut.getTime() + 7 * 864e5))}>→</button>
    </div>
    <div className="h-resume">
      <div><span className="sous">Total de la semaine</span><b>{duree(total)}</b></div>
      <div className="h-points" aria-label={`${lignes.length} jours remplis sur 5`}>{jours.map((d, i) => <span key={i} className={trouve(d) ? (trouve(d)!.statut_jour === 'absent' ? 'off' : 'ok') : ''} title={JOURS[i]}>{JOURS[i][0]}</span>)}</div>
    </div>
    <table className="table-heures"><thead><tr><th>Jour</th><th>Pas travaillé</th><th>Début</th><th>Fin</th><th>Pause (min)</th><th>Repas</th><th>Total</th><th>Statut</th></tr></thead>
      <tbody>{jours.map((d, i) => { const l = trouve(d); const ro = estPatron && cible === membre!.id; const pt = l?.statut_jour === 'absent'; const fige = ro || (l?.validation === 'fait' && !estPatron); return <tr key={`${iso(d)}-${l?.statut_jour ?? ''}`} className={(iso(d) === iso(new Date()) ? 'auj' : '') + (pt ? ' pas-travaille' : '')}>
        <td className="h-jour">{JOURS[i]} {d.getDate()}</td>
        <td data-label="Pas travaillé" className="h-pt"><label><input type="checkbox" disabled={fige} checked={pt} onChange={e => pasTravaille(d, e.target.checked)} /> <span>Pas travaillé</span></label></td>
        <td data-label="Début"><input type="time" disabled={ro || l?.validation === 'fait' && !estPatron} defaultValue={l?.debut?.slice(0, 5) ?? ''} onBlur={e => e.target.value && enregistrer(d, { debut: e.target.value })} /></td>
        <td data-label="Fin"><input type="time" disabled={ro || l?.validation === 'fait' && !estPatron} defaultValue={l?.fin?.slice(0, 5) ?? ''} onBlur={e => e.target.value && enregistrer(d, { fin: e.target.value })} /></td>
        <td data-label="Pause (min)"><input type="number" min={0} style={{ width: 70 }} disabled={ro || l?.validation === 'fait' && !estPatron} defaultValue={l?.pause_minutes ?? ''} onBlur={e => e.target.value !== '' && enregistrer(d, { pause: Number(e.target.value) })} /></td>
        <td data-label="Repas"><input type="checkbox" disabled={ro} checked={l?.repas ?? false} onChange={e => enregistrer(d, { repas: e.target.checked })} />
          {l?.ticket_chemin && <button className="lien" title="Voir le justificatif" onClick={async () => { const u = await urlImage(l.ticket_chemin!); if (u) window.open(u, '_blank') }}>🧾</button>}</td>
        <td data-label="Total">{l ? duree(l.minutes_travaillees) : '—'}</td>
        <td data-label="Statut">{pt && <span className="h-pt-tag">🚫 Pas travaillé </span>}{l ? (estPatron && !ro ? <button onClick={() => valider(l)}>{l.validation === 'fait' ? 'fait ✓' : 'déc → valider'}</button> : l.validation === 'fait' ? '✅ Validé par le patron' : '⏳ En attente de validation') : ''}</td>
      </tr> })}</tbody></table>
    {!estPatron && <button className="primaire h-envoi" disabled={!complet} onClick={semaineComplete}>Envoyer ma semaine au patron</button>}
  </>
}
