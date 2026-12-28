import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useDialogues } from '../lib/dialogues'
import { METIERS, MODELES, ICONES, AVEC_PHOTO, resume, quantiteTexte, periodeTexte, type LigneMateriel, type Modele } from '../lib/catalogueMateriel'

interface Choix { qte: string; det: Record<string, string>; note: string; du: string; au: string }
const vide = (): Choix => ({ qte: '1', det: {}, note: '', du: '', au: '' })
const prevenir = () => window.dispatchEvent(new Event('artiko-materiel'))

/** Matériel à prévoir sur un chantier. Le patron coche ce qu'il faut ; le salarié affecté consulte (lecture seule). */
export default function MaterielPrevu({ chantierId, entrepriseId, lecture }: { chantierId: string; entrepriseId: string; lecture?: boolean }) {
  const { confirmer } = useDialogues()
  const [liste, setListe] = useState<LigneMateriel[]>([])
  const [ajout, setAjout] = useState(false)
  const [metier, setMetier] = useState<string>(METIERS[0])
  const [sel, setSel] = useState<Record<string, Choix>>({})
  const [libre, setLibre] = useState<{ nom: string; unite: string } & Choix | null>(null)
  const [msg, setMsg] = useState('')

  async function charger() {
    const { data } = await supabase.from('chantier_materiel').select('*').eq('chantier_id', chantierId).order('created_at')
    setListe((data ?? []) as LigneMateriel[])
  }
  useEffect(() => { charger() }, [chantierId])

  function fermer() { setAjout(false); setSel({}); setLibre(null); setMsg('') }
  const basculer = (id: string) => setSel(s => { const n = { ...s }; if (n[id]) delete n[id]; else n[id] = vide(); return n })
  const maj = (id: string, p: Partial<Choix>) => setSel(s => ({ ...s, [id]: { ...s[id], ...p } }))
  const nombre = (t: string) => Number(t.replace(',', '.'))
  const total = Object.keys(sel).length + (libre ? 1 : 0)

  async function enregistrer() {
    const lignes: Record<string, unknown>[] = []
    for (const [id, c] of Object.entries(sel)) {
      const m = MODELES.find(x => x.id === id)!
      if (!(nombre(c.qte) > 0)) { setMsg(`Indique la quantité : ${m.label}.`); return }
      const details = Object.fromEntries(Object.entries(c.det).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, /^\d+([.,]\d+)?$/.test(v.trim()) ? Number(v.replace(',', '.')) : v.trim()]))
      if (c.au && !c.du) { setMsg(`Indique la date de début : ${m.label}.`); return }
      if (c.du && c.au && c.au < c.du) { setMsg(`La date de fin est avant le début : ${m.label}.`); return }
      lignes.push({ entreprise_id: entrepriseId, chantier_id: chantierId, categorie: m.categorie, designation: m.label, quantite: nombre(c.qte), unite: m.unite, details, note: c.note.trim() || null, date_debut: c.du || null, date_fin: c.au || null })
    }
    if (libre) {
      if (!libre.nom.trim()) { setMsg('Indique le nom du matériel.'); return }
      if (!(nombre(libre.qte) > 0)) { setMsg('Indique la quantité du matériel libre.'); return }
      lignes.push({ entreprise_id: entrepriseId, chantier_id: chantierId, categorie: 'Autre', designation: libre.nom.trim(), quantite: nombre(libre.qte), unite: libre.unite || 'pièce', details: {}, note: libre.note.trim() || null, date_debut: libre.du || null, date_fin: libre.au || null })
    }
    if (!lignes.length) { setMsg('Coche au moins un matériel.'); return }
    const { error } = await supabase.from('chantier_materiel').insert(lignes)
    if (error) { setMsg(error.message); return }
    fermer(); charger(); prevenir()
  }
  async function retirer(l: LigneMateriel) {
    if (!await confirmer({ titre: `Retirer « ${l.designation} » de la liste ?`, bouton: 'Retirer', danger: true, double: true })) return
    await supabase.from('chantier_materiel').delete().eq('id', l.id); charger(); prevenir()
  }

  const Visuel = ({ m }: { m: Modele }) => AVEC_PHOTO.has(m.id)
    ? <img src={`${import.meta.env.BASE_URL}materiel/${m.id}.jpg`} alt="" loading="lazy" />
    : <span className="mat-icone" aria-hidden>{ICONES[m.id] ?? '🧰'}</span>

  const metiersListe = METIERS.filter(m => liste.some(l => l.categorie === m))
  const choisis = MODELES.filter(m => sel[m.id])
  return <div className="mat-prevu">
    {liste.length === 0 && <p className="sous">{lecture ? 'Aucun matériel prévu pour ce chantier.' : 'Rien de prévu pour l’instant.'}</p>}
    {metiersListe.map(m => <div key={m} className="mat-groupe"><div className="mat-cat">{m}</div>
      {liste.filter(l => l.categorie === m).map(l => <div className="mat-ligne" key={l.id}>
        <div><b>{l.designation}</b><span className="mat-qte">{quantiteTexte(l)}</span>
          {periodeTexte(l) && <div className="mat-date">📅 {periodeTexte(l)}</div>}
          {resume(l) && <div className="sous">{resume(l)}</div>}</div>
        {!lecture && <button className="supprimer" aria-label="Retirer" title="Retirer" onClick={() => retirer(l)}>🗑</button>}
      </div>)}</div>)}

    {!lecture && !ajout && <p><button onClick={() => setAjout(true)}>＋ Ajouter du matériel</button></p>}
    {!lecture && ajout && <div className="mat-form">
      <div className="puces">{METIERS.map(m => {
        const n = MODELES.filter(x => x.categorie === m && sel[x.id]).length + (m === 'Autre' && libre ? 1 : 0)
        return <button key={m} className={'puce' + (metier === m ? ' on' : '')} onClick={() => setMetier(m)}>{m}{n > 0 && <span className="puce-n">{n}</span>}</button>
      })}</div>

      {metier !== 'Autre' && <div className="mat-grille">{MODELES.filter(m => m.categorie === metier).map(m => <button key={m.id} className={'mat-carte' + (sel[m.id] ? ' on' : '')} onClick={() => basculer(m.id)} aria-pressed={!!sel[m.id]}>
        <span className="mat-photo"><Visuel m={m} /></span>
        <span className="mat-coche" aria-hidden>{sel[m.id] ? '✔' : ''}</span>
        <span className="mat-nom">{m.label}</span>
      </button>)}</div>}
      {metier === 'Autre' && <div className="mat-grille"><button className={'mat-carte' + (libre ? ' on' : '')} onClick={() => setLibre(l => l ? null : { nom: '', unite: 'pièce', ...vide() })} aria-pressed={!!libre}>
        <span className="mat-photo"><span className="mat-icone" aria-hidden>➕</span></span>
        <span className="mat-coche" aria-hidden>{libre ? '✔' : ''}</span>
        <span className="mat-nom">Autre matériel (je l’écris)</span>
      </button></div>}

      {total > 0 && <div className="mat-precis"><h5>Précise pour chaque matériel</h5>
        {choisis.map(m => <div className="mat-bloc" key={m.id}>
          <div className="mat-bloc-tete"><span className="mat-mini"><Visuel m={m} /></span><b>{m.label}</b><button className="mat-x" aria-label="Décocher" onClick={() => basculer(m.id)}>✕</button></div>
          {m.aide && <p className="sous mat-aide">ℹ️ {m.aide}</p>}
          <div className="mat-champs">
            <label>Quantité ({m.unite})<input inputMode="decimal" value={sel[m.id].qte} onChange={e => maj(m.id, { qte: e.target.value })} /></label>
            {m.champs.map(c => <label key={c.cle}>{c.label}{c.unite ? ` (${c.unite})` : ''}
              {c.options ? <select value={sel[m.id].det[c.cle] ?? ''} onChange={e => maj(m.id, { det: { ...sel[m.id].det, [c.cle]: e.target.value } })}><option value="">—</option>{c.options.map(o => <option key={o}>{o}</option>)}</select>
                : <input inputMode={c.unite ? 'decimal' : 'text'} value={sel[m.id].det[c.cle] ?? ''} onChange={e => maj(m.id, { det: { ...sel[m.id].det, [c.cle]: e.target.value } })} />}</label>)}
            <label>Du (date)<input type="date" value={sel[m.id].du} onChange={e => maj(m.id, { du: e.target.value })} /></label>
            <label>Au (facultatif)<input type="date" min={sel[m.id].du || undefined} value={sel[m.id].au} onChange={e => maj(m.id, { au: e.target.value })} /></label>
            <label className="large">Remarque (facultatif)<input placeholder="Ex. à livrer lundi matin" value={sel[m.id].note} onChange={e => maj(m.id, { note: e.target.value })} /></label>
          </div></div>)}
        {libre && <div className="mat-bloc"><div className="mat-bloc-tete"><span className="mat-mini"><span className="mat-icone">➕</span></span><b>Autre matériel</b><button className="mat-x" aria-label="Décocher" onClick={() => setLibre(null)}>✕</button></div>
          <div className="mat-champs">
            <label className="large">Matériel<input placeholder="Ex. Groupe électrogène" value={libre.nom} onChange={e => setLibre({ ...libre, nom: e.target.value })} /></label>
            <label>Quantité<input inputMode="decimal" value={libre.qte} onChange={e => setLibre({ ...libre, qte: e.target.value })} /></label>
            <label>Unité<input value={libre.unite} onChange={e => setLibre({ ...libre, unite: e.target.value })} /></label>
            <label>Du (date)<input type="date" value={libre.du} onChange={e => setLibre({ ...libre, du: e.target.value })} /></label>
            <label>Au (facultatif)<input type="date" min={libre.du || undefined} value={libre.au} onChange={e => setLibre({ ...libre, au: e.target.value })} /></label>
            <label className="large">Remarque (facultatif)<input value={libre.note} onChange={e => setLibre({ ...libre, note: e.target.value })} /></label>
          </div></div>}
      </div>}
      {msg && <p className="alerte">{msg}</p>}
      <p><button className="primaire" disabled={total === 0} onClick={enregistrer}>✔ Ajouter{total > 0 ? ` (${total})` : ''}</button> <button onClick={fermer}>✕ Annuler</button></p>
    </div>}
  </div>
}
