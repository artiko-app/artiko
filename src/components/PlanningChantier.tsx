import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useDialogues } from '../lib/dialogues'
import { iso, lundi } from '../lib/format'
import type { LigneMateriel } from '../lib/catalogueMateriel'

interface Tache { id: string; jour: string; titre: string }
const jd = (s: string) => new Date(s + 'T00:00:00')
const plus = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** Planning d'un chantier, semaine par semaine : ce qui est prévu chaque jour (tâches) et le matériel attendu ce jour-là.
 *  Le patron ajoute les tâches ; le salarié affecté consulte. */
export default function PlanningChantier({ chantierId, entrepriseId, lecture }: { chantierId: string; entrepriseId: string; lecture?: boolean }) {
  const { confirmer } = useDialogues()
  const [debut, setDebut] = useState(() => lundi())
  const [taches, setTaches] = useState<Tache[]>([])
  const [materiel, setMateriel] = useState<LigneMateriel[]>([])
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [titre, setTitre] = useState(''); const [msg, setMsg] = useState('')

  async function charger() {
    const [t, m] = await Promise.all([
      supabase.from('chantier_taches').select('id,jour,titre').eq('chantier_id', chantierId).order('created_at'),
      supabase.from('chantier_materiel').select('*').eq('chantier_id', chantierId).order('created_at')])
    setTaches((t.data ?? []) as Tache[]); setMateriel((m.data ?? []) as LigneMateriel[])
  }
  useEffect(() => { charger(); window.addEventListener('artiko-materiel', charger); return () => window.removeEventListener('artiko-materiel', charger) }, [chantierId])

  async function ajouter(jour: string) {
    if (!titre.trim()) { setMsg('Écris ce qui est prévu.'); return }
    const { error } = await supabase.from('chantier_taches').insert({ entreprise_id: entrepriseId, chantier_id: chantierId, jour, titre: titre.trim() })
    if (error) { setMsg(error.message); return }
    setOuvert(null); setTitre(''); setMsg(''); charger()
  }
  async function retirer(t: Tache) {
    if (!await confirmer({ titre: `Retirer « ${t.titre} » du planning ?`, bouton: 'Retirer', danger: true, double: true })) return
    await supabase.from('chantier_taches').delete().eq('id', t.id); charger()
  }

  const aujourdhui = iso(new Date())
  const jours = Array.from({ length: 7 }, (_, i) => plus(debut, i))
  const sansDate = materiel.filter(m => !m.date_debut)
  const duJour = (j: string) => materiel.filter(m => m.date_debut && m.date_debut <= j && j <= (m.date_fin ?? m.date_debut))
  const contenu = (j: string) => taches.some(t => t.jour === j) || duJour(j).length > 0
  const visibles = jours.filter((d, i) => i < 6 || contenu(iso(d)))
  const fin = plus(debut, 6)
  const titreSemaine = `${debut.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`

  return <div className="plan-ch">
    <div className="plan-nav">
      <button aria-label="Semaine précédente" onClick={() => setDebut(plus(debut, -7))}>◀</button>
      <b>{titreSemaine}</b>
      <button aria-label="Semaine suivante" onClick={() => setDebut(plus(debut, 7))}>▶</button>
      {iso(debut) !== iso(lundi()) && <button className="petit" onClick={() => setDebut(lundi())}>Cette semaine</button>}
    </div>
    {visibles.map(d => { const j = iso(d); const ts = taches.filter(t => t.jour === j); const mats = duJour(j)
      return <div key={j} className={'plan-jour' + (j === aujourdhui ? ' auj' : '')}>
        <div className="plan-jour-tete"><b>{d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })}</b>
          {!lecture && ouvert !== j && <button className="petit" onClick={() => { setOuvert(j); setTitre(''); setMsg('') }}>＋ Prévoir</button>}</div>
        {ts.map(t => <div key={t.id} className="plan-tache"><span>🔨 {t.titre}</span>{!lecture && <button className="supprimer" aria-label="Retirer" onClick={() => retirer(t)}>🗑</button>}</div>)}
        {mats.map(m => <div key={m.id} className="plan-mat">🧰 {m.designation}{m.date_fin && m.date_fin !== m.date_debut ? ' (en place)' : ''}</div>)}
        {ts.length === 0 && mats.length === 0 && ouvert !== j && <div className="sous">Rien de prévu</div>}
        {!lecture && ouvert === j && <div className="plan-ajout">
          <input autoFocus placeholder="Ex. Coulage béton" value={titre} onChange={e => setTitre(e.target.value)} onKeyDown={e => e.key === 'Enter' && ajouter(j)} />
          {msg && <p className="alerte">{msg}</p>}
          <button className="primaire" onClick={() => ajouter(j)}>✔ Ajouter</button> <button onClick={() => setOuvert(null)}>✕ Annuler</button>
        </div>}
      </div>})}
    {sansDate.length > 0 && <p className="sous">Matériel sans date : {sansDate.map(m => m.designation).join(', ')}.</p>}
  </div>
}
