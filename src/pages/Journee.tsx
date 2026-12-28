import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'
import { iso } from '../lib/format'
import Photos from '../components/Photos'
import Avancement from '../components/Avancement'
import MaterielPrevu from '../components/MaterielPrevu'
import PlanningChantier from '../components/PlanningChantier'
import { ouvrirDocument, telechargerDocument } from '../lib/fichiers'
import { estVideo, urlImage } from '../lib/photos'
import MeteoChantiers from '../components/MeteoChantiers'

interface Ch { id: string; nom: string; adresse: string | null; code_postal: string | null; ville: string | null; description: string | null }
interface Doc { id: string; nom: string; chemin: string; chantier_id: string }

const itineraire = (c: Ch) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.adresse, c.code_postal, c.ville].filter(Boolean).join(' '))}`

/** Accueil du salarié : ses chantiers (ceux que le patron lui a affectés), le chantier du jour en premier. */
export default function Journee() {
  const { membre, entreprise } = useSession()
  const aujourdhui = iso(new Date())
  const [chantiers, setChantiers] = useState<Ch[]>([])
  const [duJour, setDuJour] = useState<string[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [charge, setCharge] = useState(false)
  const [msg, setMsg] = useState('')
  const [collegues, setCollegues] = useState<{ id: string; prenom: string; nom: string; fonction?: string; chef_id?: string | null; equipe_id?: string | null }[]>([])
  useEffect(() => { supabase.from('membres').select('id, prenom, nom, fonction, chef_id, equipe_id').eq('actif', true).then(({ data }) => setCollegues((data ?? []) as typeof collegues)) }, [])
  const [couv, setCouv] = useState<Record<string, string>>({})
  const [note, setNote] = useState(''); const [noteOk, setNoteOk] = useState(false)

  async function charger() {
    const plan = (await supabase.from('planning').select('chantier_id').eq('membre_id', membre!.id).eq('jour', aujourdhui)).data ?? []
    setDuJour(plan.map((p: { chantier_id: string }) => p.chantier_id))
    // les règles d'accès ne renvoient que les chantiers où le patron a affecté ce salarié
    setChantiers(((await supabase.from('chantiers').select('id, nom, adresse, code_postal, ville, description')).data ?? []) as Ch[])
    setDocs(((await supabase.from('chantier_documents').select('*')).data ?? []) as Doc[])
    setCharge(true)
    // photo de couverture : la plus récente (les vidéos ne servent pas de couverture ici)
    const ph = ((await supabase.from('chantier_photos').select('chantier_id, chemin').order('created_at', { ascending: false })).data ?? []) as { chantier_id: string; chemin: string }[]
    const premiere: Record<string, string> = {}
    for (const x of ph) if (!estVideo(x.chemin) && !premiere[x.chantier_id]) premiere[x.chantier_id] = x.chemin
    const urls: Record<string, string> = {}
    for (const [id, chemin] of Object.entries(premiere)) { const u = await urlImage(chemin); if (u) urls[id] = u }
    setCouv(urls)
  }
  useEffect(() => { charger() }, [])

  async function envoyerNote(chantier?: Ch) {
    if (!note.trim()) return
    const { error } = await supabase.from('notifications').insert({ entreprise_id: entreprise!.id, titre: `Note de ${membre!.prenom} ${membre!.nom}`,
      corps: `${chantier ? chantier.nom + ' : ' : ''}${note.trim()}` })
    if (error) setMsg(error.message); else { setNote(''); setMsg(''); setNoteOk(true); setTimeout(() => setNoteOk(false), 4000) }
  }

  const tries = [...chantiers].sort((a, b) => Number(duJour.includes(b.id)) - Number(duJour.includes(a.id)))
  const chef = membre!.fonction === 'chef' ? null : (membre!.equipe_id ? collegues.find(c => c.fonction === 'chef' && c.equipe_id === membre!.equipe_id) : null) ?? (membre!.chef_id ? collegues.find(c => c.id === membre!.chef_id) : null)
  const monEquipe = membre!.fonction === 'chef' ? collegues.filter(c => c.id !== membre!.id && (c.chef_id === membre!.id || (!!membre!.equipe_id && c.equipe_id === membre!.equipe_id))) : []
  const ini = (c: { prenom: string; nom: string }) => ((c.prenom[0] ?? '') + (c.nom[0] ?? '')).toUpperCase()
  const nbJour = tries.filter(c => duJour.includes(c.id)).length
  return <>
    <header className="acc-hero">
      <h1>Bonjour {membre!.prenom}</h1>
      <p className="acc-date">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <p className="acc-jour">{!charge ? '…' : nbJour > 0 ? `${nbJour} chantier${nbJour > 1 ? 's' : ''} au programme aujourd’hui` : tries.length > 0 ? 'Rien de prévu aujourd’hui au planning' : 'Aucun chantier pour le moment'}</p>
      {chef && <div className="acc-chef"><span className="acc-av">{ini(chef)}</span><span>Ton chef d’équipe<b>{chef.prenom} {chef.nom}</b></span></div>}
    </header>

    {membre!.fonction === 'chef' && <div className="acc-equipe"><b>Mon équipe</b>
      <div className="equipe-puces">{monEquipe.map(c => <span key={c.id} className="pastille">{c.prenom} {c.nom} · {c.fonction === 'interimaire' ? 'intérimaire' : c.fonction === 'prestataire' ? 'prestataire' : 'salarié'}</span>)}
        {monEquipe.length === 0 && <span className="sous">Personne pour l'instant.</span>}</div></div>}

    {charge && tries.length === 0 && <div className="acc-vide"><div>🏗️</div><b>Ton patron ne t’a pas encore affecté à un chantier.</b><p className="sous">Dès qu’il le fait, le chantier apparaît ici avec l’adresse, les plans et l’avancement. Tu seras prévenu.</p></div>}
    {tries.map(c => {
      const adr = [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ')
      const mesDocs = docs.filter(d => d.chantier_id === c.id)
      return <article className="acc-chantier" key={c.id}>
        <div className="acc-couv" style={couv[c.id] ? { backgroundImage: `linear-gradient(180deg,#0a0a0b00 35%,#0a0a0bf2),url(${couv[c.id]})` } : undefined}>
          {duJour.includes(c.id) && <span className="acc-puce">Aujourd’hui</span>}
          <h2>{c.nom}</h2>
        </div>
        <div className="acc-corps">
          {adr ? <a className="acc-adresse" href={itineraire(c)} target="_blank" rel="noreferrer"><span>📍</span><span>{adr}</span><b>Itinéraire ›</b></a>
            : <div className="sous">Adresse pas encore renseignée.</div>}
          {c.description && <p className="acc-desc">{c.description}</p>}
          <Avancement chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre!.id} saisie joli />
          <details className="acc-pli"><summary>📎 Plans et documents{mesDocs.length > 0 && <i>{mesDocs.length}</i>}</summary>
            {mesDocs.length === 0 && <p className="sous">Aucun plan pour ce chantier.</p>}
            {mesDocs.map(d => <div key={d.id} className="acc-doc"><button className="lien" onClick={() => ouvrirDocument(d.chemin)}>{d.nom}</button><button className="lien" onClick={() => telechargerDocument(d.chemin, d.nom)}>⬇️</button></div>)}
          </details>
          <details className="acc-pli"><summary>📅 Planning du chantier</summary>
            <PlanningChantier chantierId={c.id} entrepriseId={entreprise!.id} lecture />
          </details>
          <details className="acc-pli"><summary>🧰 Matériel prévu</summary>
            <MaterielPrevu chantierId={c.id} entrepriseId={entreprise!.id} lecture />
          </details>
          <details className="acc-pli"><summary>📷 Photos et vidéos</summary>
            <Photos chantierId={c.id} entrepriseId={entreprise!.id} membreId={membre!.id} ajout onChange={charger} />
          </details>
        </div>
      </article>
    })}

    {tries.length > 0 && <MeteoChantiers titre="Météo de mes chantiers" />}

    <div className="acc-tuiles">
      <NavLink to="/materiel"><span>🧰</span>Matériel manquant</NavLink>
      <NavLink to="/absences"><span>🌴</span>Congé ou absence</NavLink>
    </div>

    <details className="acc-pli acc-note"><summary>💬 Écrire un mot au patron</summary>
      <textarea rows={3} placeholder="Un souci, un retard, une info sur le chantier…" value={note} onChange={e => setNote(e.target.value)} />
      <p><button className="primaire" disabled={!note.trim()} onClick={() => envoyerNote(tries.find(c => duJour.includes(c.id)) ?? tries[0])}>Envoyer au patron</button> {noteOk && <span className="ok">Envoyé.</span>}</p>
      {msg && <p className="alerte">{msg}</p>}
    </details>
  </>
}
