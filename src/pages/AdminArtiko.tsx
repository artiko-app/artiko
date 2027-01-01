import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useDialogues } from '../lib/dialogues'
import { dateFr } from '../lib/format'

interface Ent {
  id: string; nom: string; ville: string | null; created_at: string; plan_nom: string | null; periodicite: string | null
  statut: string | null; essai_fin: string | null; patron_nom: string | null; patron_email: string | null
  nb_salaries: number; nb_assistants: number; nb_chantiers: number; nb_documents: number; derniere_connexion: string | null
}
interface Ligne { created_at: string; entreprise_nom: string | null; detail: string | null }
const jours = (d: string) => Math.round((new Date(d).getTime() - Date.now()) / 864e5)
const il_y_a = (d: string | null) => {
  if (!d) return 'jamais'
  const n = -jours(d); if (n <= 0) return "aujourd'hui"; if (n === 1) return 'hier'; return `il y a ${n} jours`
}
const FILTRES = [['tous', 'Toutes'], ['essai', 'En essai'], ['actif', 'Actives'], ['stop', 'Suspendues / expirées'], ['dormant', 'Sans connexion 14 j']] as const
type Filtre = typeof FILTRES[number][0]
const expiree = (e: Ent) => e.statut === 'annule' || e.statut === 'impaye' || (e.statut === 'essai' && !!e.essai_fin && jours(e.essai_fin) < 0)

/** Espace réservé au compte Artiko (contrôlé côté base de données) : suivi des entreprises clientes, sans accès à leurs données. */
export default function AdminArtiko() {
  const { confirmer, informer } = useDialogues()
  const [liste, setListe] = useState<Ent[] | null>(null); const [journal, setJournal] = useState<Ligne[]>([])
  const [filtre, setFiltre] = useState<Filtre>('tous'); const [rech, setRech] = useState(''); const [erreur, setErreur] = useState('')

  async function charger() {
    const [a, j] = await Promise.all([supabase.rpc('admin_entreprises'), supabase.rpc('admin_journal_liste')])
    if (a.error) { setErreur(a.error.message); return }
    setListe((a.data ?? []) as Ent[]); setJournal((j.data ?? []) as Ligne[])
  }
  useEffect(() => { charger() }, [])

  async function agir(e: Ent, action: 'prolonger' | 'suspendre' | 'activer', nbJours = 14) {
    const t = action === 'prolonger' ? `Prolonger l’essai de « ${e.nom} » de ${nbJours} jours ?`
      : action === 'suspendre' ? `Suspendre « ${e.nom} » ?` : `Activer « ${e.nom} » sans paiement ?`
    const txt = action === 'suspendre' ? 'Son espace passe en lecture seule : il ne peut plus rien modifier, mais ses données restent.'
      : action === 'activer' ? 'L’abonnement passe en « actif » (offert ou réglé hors Stripe).' : undefined
    if (!await confirmer({ titre: t, texte: txt, bouton: action === 'prolonger' ? 'Prolonger' : action === 'suspendre' ? 'Suspendre' : 'Activer', danger: action === 'suspendre', double: action !== 'prolonger' })) return
    const { error } = await supabase.rpc('admin_modifier_abonnement', { p_entreprise: e.id, p_action: action, p_jours: nbJours })
    if (error) await informer('Action impossible', error.message); else charger()
  }

  const vues = useMemo(() => (liste ?? []).filter(e => {
    if (rech && !`${e.nom} ${e.ville ?? ''} ${e.patron_nom ?? ''} ${e.patron_email ?? ''}`.toLowerCase().includes(rech.toLowerCase())) return false
    if (filtre === 'essai') return e.statut === 'essai' && !expiree(e)
    if (filtre === 'actif') return e.statut === 'actif'
    if (filtre === 'stop') return expiree(e)
    if (filtre === 'dormant') return !e.derniere_connexion || -jours(e.derniere_connexion) >= 14
    return true
  }), [liste, filtre, rech])

  if (erreur) return <><h1>Admin Artiko</h1><p className="alerte">{erreur}</p></>
  if (!liste) return <><h1>Admin Artiko</h1><p className="sous">Chargement…</p></>
  const n = (f: (e: Ent) => boolean) => liste.filter(f).length
  const semaine = n(e => -jours(e.created_at) <= 7)

  return <>
    <h1>🛡️ Admin Artiko</h1>
    <p className="sous">Visible par toi seul. Tu vois les chiffres et les coordonnées des patrons, jamais leurs clients, devis ou heures.</p>
    <div className="adm-chiffres">
      <div><b>{liste.length}</b><span>entreprises</span></div>
      <div><b>{n(e => e.statut === 'essai' && !expiree(e))}</b><span>en essai</span></div>
      <div><b>{n(e => e.statut === 'actif')}</b><span>actives</span></div>
      <div><b>{n(expiree)}</b><span>stoppées</span></div>
      <div><b>{semaine}</b><span>inscrites en 7 j</span></div>
    </div>
    <input className="adm-rech" type="search" placeholder="Chercher une entreprise, une ville, un patron…" value={rech} onChange={e => setRech(e.target.value)} />
    <div className="segments adm-filtres" role="group" aria-label="Filtrer">
      {FILTRES.map(([k, l]) => <button type="button" key={k} className={filtre === k ? 'actif' : ''} onClick={() => setFiltre(k)}>{l}</button>)}
    </div>
    {vues.length === 0 && <p className="sous">Aucune entreprise pour ce filtre.</p>}
    {vues.map(e => <div className="adm-ent" key={e.id}>
      <div className="adm-tete">
        <b>{e.nom}</b>{e.ville && <span className="sous"> · {e.ville}</span>}
        <span className={'adm-statut ' + (expiree(e) ? 'stop' : e.statut ?? '')}>{expiree(e) ? (e.statut === 'essai' ? 'essai terminé' : e.statut === 'annule' ? 'suspendu' : 'impayé') : e.statut === 'essai' ? 'essai' : 'actif'}</span>
      </div>
      <div className="sous">{e.plan_nom ?? '—'}{e.periodicite ? ` · ${e.periodicite}` : ''}
        {e.statut === 'essai' && e.essai_fin && (jours(e.essai_fin) >= 0 ? ` · essai : encore ${jours(e.essai_fin)} j` : ` · essai fini le ${dateFr(e.essai_fin)}`)}</div>
      <div className="adm-ligne">Inscrite le {dateFr(e.created_at)} · dernière connexion : <b>{il_y_a(e.derniere_connexion)}</b></div>
      <div className="adm-ligne">{e.nb_salaries} salarié{e.nb_salaries > 1 ? 's' : ''}{e.nb_assistants > 0 && ` + ${e.nb_assistants} assistant${e.nb_assistants > 1 ? 's' : ''}`} · {e.nb_chantiers} chantier{e.nb_chantiers > 1 ? 's' : ''} · {e.nb_documents} devis/factures</div>
      <div className="adm-ligne">Patron : {e.patron_nom || '—'}{e.patron_email && <> · <a href={`mailto:${e.patron_email}`}>{e.patron_email}</a></>}</div>
      <div className="adm-actions">
        <button onClick={() => agir(e, 'prolonger', 7)}>+7 jours</button>
        <button onClick={() => agir(e, 'prolonger', 14)}>+14 jours</button>
        {e.statut !== 'actif' && <button onClick={() => agir(e, 'activer')}>✔ Activer</button>}
        {e.statut !== 'annule' && <button className="danger" onClick={() => agir(e, 'suspendre')}>⏸ Suspendre</button>}
      </div>
    </div>)}
    <SuperPdp />
    {journal.length > 0 && <><h2>Journal de tes actions</h2>
      {journal.map((l, i) => <div className="ligne" key={i}><div><b>{l.entreprise_nom}</b> · {l.detail}</div><span className="sous">{new Date(l.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>)}</>}
  </>
}

/** Tests de la connexion Super PDP (bac à sable) : vérifie les clés, envoie une facture de test. */
function SuperPdp() {
  const [sortie, setSortie] = useState(''); const [occupe, setOccupe] = useState(false); const [numero, setNumero] = useState('')
  async function lancer(action: string, extra: Record<string, unknown> = {}) {
    setOccupe(true); setSortie('…')
    const { data, error } = await supabase.functions.invoke('superpdp', { body: { action, ...extra } })
    let texte = data
    if (error) { try { texte = await (error as { context?: Response }).context?.json() } catch { texte = { erreur: error.message } } }
    setSortie(JSON.stringify(texte, null, 2).slice(0, 4000)); setOccupe(false)
    return texte
  }
  return <>
    <h2>Factures électroniques (Super PDP · test)</h2>
    <p className="sous">Application Super PDP en bac à sable : aucune vraie facture n’est envoyée.</p>
    <div className="adm-actions">
      <button disabled={occupe} onClick={() => lancer('connexion')}>Tester la connexion</button>
      <button disabled={occupe} onClick={() => lancer('facture_test')}>Envoyer une facture de test</button>
    </div>
    <div className="adm-actions"><input inputMode="numeric" placeholder="N° de facture Super PDP" value={numero} onChange={e => setNumero(e.target.value)} /><button disabled={occupe || !numero} onClick={() => lancer('statut', { id: numero })}>Voir le statut</button></div>
    {sortie && <pre className="adm-sortie">{sortie}</pre>}
  </>
}
