import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useDialogues } from '../lib/dialogues'
import { METIERS, MODELES, resume, quantiteTexte, type LigneMateriel, type Modele } from '../lib/catalogueMateriel'

/** Matériel à prévoir sur un chantier. Le patron ajoute et retire ; le salarié affecté consulte (lecture seule). */
export default function MaterielPrevu({ chantierId, entrepriseId, lecture }: { chantierId: string; entrepriseId: string; lecture?: boolean }) {
  const { confirmer } = useDialogues()
  const [liste, setListe] = useState<LigneMateriel[]>([])
  const [ajout, setAjout] = useState(false)
  const [metier, setMetier] = useState<string>(METIERS[0])
  const [modele, setModele] = useState<Modele | null>(null)
  const [libre, setLibre] = useState(false)
  const [qte, setQte] = useState('1'); const [det, setDet] = useState<Record<string, string>>({}); const [note, setNote] = useState(''); const [nomLibre, setNomLibre] = useState(''); const [uniteLibre, setUniteLibre] = useState('pièce')
  const [msg, setMsg] = useState('')

  async function charger() {
    const { data } = await supabase.from('chantier_materiel').select('*').eq('chantier_id', chantierId).order('created_at')
    setListe((data ?? []) as LigneMateriel[])
  }
  useEffect(() => { charger() }, [chantierId])

  function fermer() { setAjout(false); setModele(null); setLibre(false); setQte('1'); setDet({}); setNote(''); setNomLibre(''); setMsg('') }
  function choisir(m: Modele) { setModele(m); setLibre(false); setQte('1'); setDet({}); setNote('') }

  async function enregistrer() {
    const q = Number(qte.replace(',', '.'))
    const designation = libre ? nomLibre.trim() : modele?.label
    if (!designation) { setMsg('Indique le matériel.'); return }
    if (!(q > 0)) { setMsg('Indique une quantité.'); return }
    const details = Object.fromEntries(Object.entries(det).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, /^\d+([.,]\d+)?$/.test(v.trim()) ? Number(v.replace(',', '.')) : v.trim()]))
    const { error } = await supabase.from('chantier_materiel').insert({
      entreprise_id: entrepriseId, chantier_id: chantierId, categorie: libre ? 'Autre' : modele!.categorie, designation, quantite: q,
      unite: libre ? uniteLibre : modele!.unite, details, note: note.trim() || null,
    })
    if (error) { setMsg(error.message); return }
    fermer(); charger()
  }
  async function retirer(l: LigneMateriel) {
    if (!await confirmer({ titre: `Retirer « ${l.designation} » de la liste ?`, bouton: 'Retirer', danger: true, double: true })) return
    await supabase.from('chantier_materiel').delete().eq('id', l.id); charger()
  }

  const parMetier = METIERS.filter(m => liste.some(l => l.categorie === m))
  return <div className="mat-prevu">
    {liste.length === 0 && <p className="sous">{lecture ? 'Aucun matériel prévu pour ce chantier.' : 'Rien de prévu pour l’instant.'}</p>}
    {parMetier.map(m => <div key={m} className="mat-groupe"><div className="mat-cat">{m}</div>
      {liste.filter(l => l.categorie === m).map(l => <div className="mat-ligne" key={l.id}>
        <div><b>{l.designation}</b><span className="mat-qte">{quantiteTexte(l)}</span>
          {resume(l) && <div className="sous">{resume(l)}</div>}</div>
        {!lecture && <button className="supprimer" aria-label="Retirer" title="Retirer" onClick={() => retirer(l)}>🗑</button>}
      </div>)}</div>)}

    {!lecture && !ajout && <p><button onClick={() => setAjout(true)}>＋ Ajouter du matériel</button></p>}
    {!lecture && ajout && <div className="mat-form">
      <div className="puces">{METIERS.map(m => <button key={m} className={'puce' + (!libre && metier === m ? ' on' : '')} onClick={() => { setMetier(m); setModele(null); setLibre(m === 'Autre') }}>{m}</button>)}</div>
      {!libre && <div className="mat-modeles">{MODELES.filter(m => m.categorie === metier).map(m => <button key={m.id} className={'mat-modele' + (modele?.id === m.id ? ' on' : '')} onClick={() => choisir(m)}>{m.label}</button>)}</div>}
      {modele?.aide && <p className="sous mat-aide">ℹ️ {modele.aide}</p>}
      {(modele || libre) && <div className="mat-champs">
        {libre && <label>Matériel<input placeholder="Ex. Groupe électrogène" value={nomLibre} onChange={e => setNomLibre(e.target.value)} /></label>}
        <label>{libre ? 'Quantité' : `Quantité (${modele!.unite})`}<input inputMode="decimal" value={qte} onChange={e => setQte(e.target.value)} /></label>
        {libre && <label>Unité<input value={uniteLibre} onChange={e => setUniteLibre(e.target.value)} /></label>}
        {modele?.champs.map(c => <label key={c.cle}>{c.label}{c.unite ? ` (${c.unite})` : ''}
          {c.options ? <select value={det[c.cle] ?? ''} onChange={e => setDet({ ...det, [c.cle]: e.target.value })}><option value="">—</option>{c.options.map(o => <option key={o}>{o}</option>)}</select>
            : <input inputMode={c.unite ? 'decimal' : 'text'} value={det[c.cle] ?? ''} onChange={e => setDet({ ...det, [c.cle]: e.target.value })} />}</label>)}
        <label className="large">Remarque (facultatif)<input placeholder="Ex. à livrer lundi matin" value={note} onChange={e => setNote(e.target.value)} /></label>
      </div>}
      {msg && <p className="alerte">{msg}</p>}
      <p><button className="primaire" disabled={!modele && !libre} onClick={enregistrer}>✔ Ajouter</button> <button onClick={fermer}>✕ Annuler</button></p>
    </div>}
  </div>
}
