import { ChangeEvent, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { euros } from '../lib/format'
import { csv, telecharger } from '../lib/telecharger'
import { lireCsv } from '../lib/importCsv'
import { useDialogues } from '../lib/dialogues'
import type { Article } from '../lib/types'

const VIDE = { designation: '', unite: 'u', prix: '', tva: '10' }

// Bibliothèque de prestations et de fournitures : un article, une fois saisi, se choisit en 2 secondes dans un devis.
export default function Articles({ liste, onChange }: { liste: Article[]; onChange: () => void }) {
  const { entreprise } = useSession(); const { confirmer, informer } = useDialogues()
  const [f, setF] = useState(VIDE); const [msg, setMsg] = useState(''); const [rech, setRech] = useState('')
  const prix = (v: string) => Math.round(Number(v.replace(',', '.')) * 100)

  async function ajouter() {
    setMsg('')
    if (!f.designation.trim()) return setMsg('Écris le nom de l’article.')
    if (!(prix(f.prix) >= 0)) return setMsg('Le prix doit être un nombre.')
    const { error } = await supabase.from('articles').insert({ entreprise_id: entreprise!.id, designation: f.designation.trim(), unite: f.unite.trim() || 'u', prix_unitaire_cents: prix(f.prix || '0'), tva_taux: Number(f.tva) })
    if (error) return setMsg(error.message)
    setF(VIDE); onChange()
  }
  async function supprimer(a: Article) {
    if (!await confirmer({ titre: `Supprimer « ${a.designation} » ?`, texte: 'Les devis déjà faits ne changent pas.', bouton: 'Supprimer', danger: true })) return
    await supabase.from('articles').delete().eq('id', a.id); onChange()
  }
  async function importer(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]; e.target.value = ''; if (!fichier) return
    const lignes = lireCsv(await fichier.text())
    const taux = [0, 5.5, 10, 20]
    const valides = lignes.map(l => {
      const nom = (l.designation ?? l.nom ?? l.article ?? l.libelle ?? '').trim(); const p = Number(String(l.prix ?? l.prix_ht ?? l['prix unitaire'] ?? '0').replace(/[^\d,.-]/g, '').replace(',', '.'))
      const t = Number(String(l.tva ?? '10').replace(',', '.').replace('%', '')); return { nom, p, t, u: (l.unite ?? l.unité ?? 'u').trim() || 'u' }
    }).filter(x => x.nom && Number.isFinite(x.p))
    if (!valides.length) return informer('Import impossible', 'Je ne trouve aucune ligne. Le fichier doit avoir une ligne de titres : designation;unite;prix;tva')
    if (!await confirmer({ titre: `Ajouter ${valides.length} article${valides.length > 1 ? 's' : ''} ?`, bouton: 'Ajouter' })) return
    const { error } = await supabase.from('articles').insert(valides.map(x => ({ entreprise_id: entreprise!.id, designation: x.nom, unite: x.u, prix_unitaire_cents: Math.round(x.p * 100), tva_taux: taux.includes(x.t) ? x.t : 10 })))
    if (error) return informer('Import impossible', error.message)
    onChange()
  }
  const modele = () => telecharger('modele-articles.csv', csv([['designation', 'unite', 'prix', 'tva'], ['Pose de carrelage', 'm²', '45', '10'], ['Peinture murs', 'm²', '22', '10']]))
  const vus = liste.filter(a => a.designation.toLowerCase().includes(rech.toLowerCase()))

  return <div className="bloc articles">
    <b>📚 Mes articles</b>
    <p className="sous">Enregistre tes prestations et fournitures une fois. Dans un devis, tape les premières lettres : le prix se remplit tout seul.</p>
    <div className="grille art-form">
      <input placeholder="Article (ex. Pose de carrelage)" value={f.designation} onChange={e => setF({ ...f, designation: e.target.value })} />
      <input placeholder="Unité" value={f.unite} onChange={e => setF({ ...f, unite: e.target.value })} />
      <input inputMode="decimal" placeholder="Prix HT" value={f.prix} onChange={e => setF({ ...f, prix: e.target.value })} />
      <select value={f.tva} onChange={e => setF({ ...f, tva: e.target.value })}><option value="20">TVA 20 %</option><option value="10">TVA 10 %</option><option value="5.5">TVA 5,5 %</option><option value="0">TVA 0 %</option></select>
    </div>
    {msg && <p className="alerte">{msg}</p>}
    <p className="actions"><button className="primaire" onClick={ajouter}>＋ Ajouter l’article</button>
      <label className="bouton-fichier">📥 Importer un fichier<input type="file" accept=".csv,text/csv,text/plain" hidden onChange={importer} /></label>
      <button onClick={modele}>Modèle à remplir</button></p>
    {liste.length > 6 && <input type="search" className="recherche" placeholder="Chercher un article…" value={rech} onChange={e => setRech(e.target.value)} />}
    {liste.length === 0 ? <p className="sous">Aucun article pour l’instant.</p> : <div className="art-liste">
      {vus.map(a => <div className="art" key={a.id}><div><b>{a.designation}</b><span className="sous">{euros(a.prix_unitaire_cents)} / {a.unite} · TVA {a.tva_taux} %</span></div>
        <button className="cli-rond danger" aria-label="Supprimer" onClick={() => supprimer(a)}>🗑</button></div>)}</div>}
  </div>
}
