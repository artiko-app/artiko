import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import type { Client } from '../lib/types'
import { useDialogues } from '../lib/dialogues'
import { lireCsv } from '../lib/importCsv'
import { csv, telecharger } from '../lib/telecharger'


const VIDE = { nom: '', type: 'particulier', email: '', telephone: '', adresse: '', code_postal: '', ville: '', siren: '', tva_numero: '' }
const chiffres = (s: string) => s.replace(/\D/g, '')

export default function Clients() {
  const { confirmer, informer } = useDialogues()
  const { entreprise } = useSession()
  const [liste, setListe] = useState<Client[]>([])
  const [f, setF] = useState(VIDE)
  const [msg, setMsg] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const [modif, setModif] = useState<string | null>(null)
  const [rech, setRech] = useState('')
  const fermer = () => { setOuvert(false); setModif(null); setF(VIDE); setMsg('') }
  function modifier(c: Client) {
    const x = c as Client & Record<string, string | null>
    setF({ nom: c.nom, type: c.type, email: x.email ?? '', telephone: x.telephone ?? '', adresse: x.adresse ?? '', code_postal: x.code_postal ?? '', ville: x.ville ?? '', siren: x.siret ?? x.siren ?? '', tva_numero: x.tva_numero ?? '' })
    setModif(c.id); setOuvert(true); setMsg(''); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const charger = async () => setListe(((await supabase.from('clients').select('*').order('nom')).data ?? []) as Client[])
  useEffect(() => { charger() }, [])

  async function ajouter(e: FormEvent) {
    e.preventDefault()
    const num = chiffres(f.siren)
    if (f.type === 'professionnel' && num && num.length !== 9 && num.length !== 14) return setMsg('Le SIREN a 9 chiffres (ou 14 chiffres pour un SIRET).')
    const { siren: _s, ...reste } = f
    const valeurs = { ...reste, siren: num ? num.slice(0, 9) : null, siret: num.length === 14 ? num : null,
      tva_numero: f.tva_numero.replace(/\s+/g, '').toUpperCase() || null, adresse: f.adresse || null, code_postal: f.code_postal || null, ville: f.ville || null }
    const { error } = modif ? await supabase.from('clients').update(valeurs).eq('id', modif) : await supabase.from('clients').insert({ ...valeurs, entreprise_id: entreprise!.id })
    if (error) setMsg(error.message); else { fermer(); charger() }
  }
  async function supprimer(id: string) {
    if (await confirmer({ titre: 'Supprimer ce client ?', bouton: 'Supprimer', danger: true, double: true })) { await supabase.from('clients').delete().eq('id', id); charger() }
  }
  const pro = f.type === 'professionnel'
  async function importer(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0]; e.target.value = ''; if (!fichier) return
    const lignes = lireCsv(await fichier.text())
    const pris = (l: Record<string, string>, ...cles: string[]) => { for (const c of cles) if (l[c]?.trim()) return l[c].trim(); return '' }
    const nouveaux = lignes.map(l => {
      const nom = pris(l, 'nom', 'client', 'raison sociale', 'societe', 'nom prenom'); const num = chiffres(pris(l, 'siren', 'siret'))
      const pro = /pro|soci|entrep/i.test(pris(l, 'type')) || num.length >= 9
      return { entreprise_id: entreprise!.id, nom, type: pro ? 'professionnel' : 'particulier', email: pris(l, 'email', 'e mail', 'mail') || null, telephone: pris(l, 'telephone', 'tel', 'mobile', 'portable') || null,
        adresse: pris(l, 'adresse', 'rue') || null, code_postal: pris(l, 'code postal', 'cp') || null, ville: pris(l, 'ville', 'commune') || null,
        siren: num.length >= 9 ? num.slice(0, 9) : null, siret: num.length === 14 ? num : null, tva_numero: pris(l, 'tva', 'n tva', 'numero tva').replace(/\s+/g, '').toUpperCase() || null }
    }).filter(c => c.nom)
    if (!nouveaux.length) return informer('Import impossible', 'Je ne trouve aucun client. Le fichier doit avoir une ligne de titres avec au moins une colonne « nom ». Télécharge le modèle pour voir.')
    const deja = new Set(liste.map(c => c.nom.trim().toLowerCase()))
    const aAjouter = nouveaux.filter(c => !deja.has(c.nom.toLowerCase()))
    if (!aAjouter.length) return informer('Rien à ajouter', 'Tous ces clients existent déjà.')
    if (!await confirmer({ titre: `Ajouter ${aAjouter.length} client${aAjouter.length > 1 ? 's' : ''} ?`, texte: nouveaux.length > aAjouter.length ? `${nouveaux.length - aAjouter.length} existent déjà et sont ignorés.` : undefined, bouton: 'Ajouter' })) return
    const { error } = await supabase.from('clients').insert(aAjouter)
    if (error) return informer('Import impossible', error.message)
    charger()
  }
  const modele = () => telecharger('modele-clients.csv', csv([['nom', 'type', 'email', 'telephone', 'adresse', 'code postal', 'ville', 'siren'], ['Boulangerie Martin', 'professionnel', 'contact@martin.fr', '0240000000', '12 rue du Pain', '44000', 'Nantes', '123456789'], ['M. et Mme Durand', 'particulier', 'durand@mail.fr', '0600000000', '3 rue des Roses', '44150', 'Ancenis', '']]))
  const vus = liste.filter(c => !rech || [c.nom, c.ville, c.email, c.telephone].filter(Boolean).join(' ').toLowerCase().includes(rech.toLowerCase()))

  return <>
    <h1>Clients</h1>
    <p className="sous">Pour la facture électronique, un client professionnel doit avoir une adresse complète et son SIREN (9 chiffres).</p>
    {!ouvert && <button className="primaire pleine-largeur" onClick={() => setOuvert(true)}>＋ Ajouter un nouveau client</button>}
    {!ouvert && <p className="actions import-clients"><label className="bouton-fichier">📥 Importer depuis Excel (CSV)<input type="file" accept=".csv,text/csv,text/plain" hidden onChange={importer} /></label><button onClick={modele}>Modèle à remplir</button></p>}
    {liste.length > 5 && <input type="search" className="recherche" placeholder="Chercher un client…" value={rech} onChange={e => setRech(e.target.value)} />}
    {ouvert && <form className="grille carte-form" onSubmit={ajouter}>
      <b className="pleine">{modif ? 'Modifier le client' : 'Nouveau client'}</b>
      <div className="pleine segments deux" role="group" aria-label="Type de client">
        <button type="button" className={f.type === 'particulier' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'particulier' })}><span>🏠</span>Particulier</button>
        <button type="button" className={f.type === 'professionnel' ? 'actif' : ''} onClick={() => setF({ ...f, type: 'professionnel' })}><span>🏢</span>Professionnel</button></div>
      <input required autoFocus placeholder="Nom / raison sociale" value={f.nom} onChange={e => setF({ ...f, nom: e.target.value })} />
      <input type="email" placeholder="E-mail" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <input type="tel" placeholder="Téléphone" value={f.telephone} onChange={e => setF({ ...f, telephone: e.target.value })} />
      <input placeholder="Adresse de facturation" value={f.adresse} onChange={e => setF({ ...f, adresse: e.target.value })} />
      <input placeholder="Code postal" value={f.code_postal} onChange={e => setF({ ...f, code_postal: e.target.value })} />
      <input placeholder="Ville" value={f.ville} onChange={e => setF({ ...f, ville: e.target.value })} />
      {pro && <input placeholder="SIREN (9 chiffres) ou SIRET" value={f.siren} onChange={e => setF({ ...f, siren: e.target.value })} />}
      {pro && <input placeholder="N° de TVA (facultatif)" value={f.tva_numero} onChange={e => setF({ ...f, tva_numero: e.target.value })} />}
      {msg && <p className="alerte pleine">{msg}</p>}
      <div className="eq-valider pleine"><button className="primaire">{modif ? '✔ Enregistrer' : '✔ Ajouter ce client'}</button><button type="button" onClick={fermer}>✕ Annuler</button></div>
    </form>}
    <div className="cli-liste">{vus.map(c => {
      const manque = [c.type === 'professionnel' && !c.siren && !c.siret ? 'le SIREN' : '', !c.adresse || !c.code_postal || !c.ville ? 'l’adresse complète' : ''].filter(Boolean)
      const lieu = [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ')
      return <div className="cli" key={c.id}>
        <div className="cli-nom"><b>{c.type === 'professionnel' ? '🏢' : '🏠'} {c.nom}</b><span className="sous">{c.ville || ' '}{manque.length > 0 && <button className="cli-warn" aria-label="Infos manquantes" onClick={() => informer('À compléter', `Il manque ${manque.join(' et ')} pour ${c.nom}. Appuie sur ✏️ pour les ajouter.`)}> ⚠️ à compléter</button>}</span></div>
        <a className={'cli-rond' + (c.telephone ? '' : ' off')} aria-label="Appeler" href={c.telephone ? `tel:${c.telephone.replace(/\s+/g, '')}` : undefined}>📞</a>
        <a className={'cli-rond' + (c.email ? '' : ' off')} aria-label="Écrire" href={c.email ? `mailto:${c.email}` : undefined}>✉️</a>
        <a className={'cli-rond' + (lieu ? '' : ' off')} aria-label="Itinéraire" target="_blank" rel="noreferrer" href={lieu ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}` : undefined}>📍</a>
        <button className="cli-rond" aria-label="Modifier" onClick={() => modifier(c)}>✏️</button>
        <button className="cli-rond danger" aria-label="Supprimer" onClick={() => supprimer(c.id)}>🗑</button>
      </div>
    })}</div>
  </>
}
