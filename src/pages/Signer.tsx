import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { dateFr, euros } from '../lib/format'

interface Vue {
  numero: string; objet: string | null; date_emission: string; validite_jours: number; delai_execution: string | null; statut: string
  signe_nom: string | null; signe_le: string | null; retenue_garantie_pct: number; autoliquidation: boolean; mention_tva_reduite: string | null; expire: boolean
  entreprise: { nom: string; siret: string | null; adresse: string | null; code_postal: string | null; ville: string | null; telephone: string | null; email: string | null }
  client: string | null; ht: number; tva: number; ttc: number
  lignes: { designation: string; quantite: number; unite: string; prix_unitaire_cents: number; tva_taux: number }[]
}

// Page publique : le client lit le devis et le signe depuis son téléphone, sans compte.
export default function Signer() {
  const { token } = useParams()
  const [d, setD] = useState<Vue | null | undefined>(undefined)
  const [nom, setNom] = useState(''); const [accord, setAccord] = useState(false); const [msg, setMsg] = useState(''); const [occupe, setOccupe] = useState(false)
  const charger = async () => { const r = await supabase.rpc('devis_a_signer', { p_token: token }); setD(r.error ? null : (r.data as Vue | null)) }
  useEffect(() => { charger() }, [token])

  async function signer() {
    setMsg(''); setOccupe(true)
    const { error } = await supabase.rpc('signer_devis', { p_token: token, p_nom: nom, p_accord: accord })
    setOccupe(false)
    if (error) return setMsg(error.message)
    charger()
  }

  if (d === undefined) return <div className="signer"><p className="sous">Chargement…</p></div>
  if (d === null) return <div className="signer"><div className="signer-carte"><h1>Lien invalide</h1><p className="sous">Ce lien n’existe plus. Demande un nouveau lien à l’entreprise.</p></div></div>
  const e = d.entreprise
  const bloque = d.statut === 'refuse' || d.statut === 'annule' || d.expire
  return <div className="signer"><div className="signer-carte">
    <p className="sous">{e.nom}{e.ville ? ` · ${e.ville}` : ''}</p>
    <h1>Devis {d.numero}</h1>
    {d.objet && <p><b>{d.objet}</b></p>}
    <p className="sous">Pour {d.client ?? '—'} · émis le {dateFr(d.date_emission)} · valable {d.validite_jours} jours{d.delai_execution ? ` · délai : ${d.delai_execution}` : ''}</p>
    <div className="signer-lignes">
      {d.lignes.map((l, i) => <div key={i} className="signer-ligne"><div><b>{l.designation}</b><span className="sous">{l.quantite} {l.unite} × {euros(l.prix_unitaire_cents)} · TVA {l.tva_taux} %</span></div><b>{euros(Math.round(l.quantite * l.prix_unitaire_cents))}</b></div>)}
    </div>
    <div className="signer-totaux">
      <div>Total HT <b>{euros(d.ht)}</b></div><div>TVA <b>{euros(d.tva)}</b></div><div className="gros">Total TTC <b>{euros(d.ttc)}</b></div>
      {d.retenue_garantie_pct > 0 && <div className="sous">Retenue de garantie {d.retenue_garantie_pct} % sur le règlement.</div>}
    </div>
    {d.autoliquidation && <p className="sous">Autoliquidation de la TVA : TVA due par le preneur assujetti.</p>}
    {d.mention_tva_reduite && <p className="sous">{d.mention_tva_reduite}</p>}
    {d.signe_le ? <div className="signer-ok"><div className="gros">✅</div><b>Devis signé</b><p className="sous">Signé par {d.signe_nom} le {new Date(d.signe_le).toLocaleString('fr-FR')}.<br />{e.nom} a été prévenu. Merci !</p></div>
      : bloque ? <p className="alerte">Ce devis n’est plus disponible à la signature. Contacte {e.nom}{e.telephone ? ` au ${e.telephone}` : ''}.</p>
      : <div className="signer-form">
        <label>Ton nom et prénom<input autoComplete="name" value={nom} onChange={x => setNom(x.target.value)} placeholder="Jean Dupont" /></label>
        <label className="coche"><input type="checkbox" checked={accord} onChange={x => setAccord(x.target.checked)} /> Bon pour accord : j’accepte ce devis de {euros(d.ttc)} TTC.</label>
        {msg && <p className="alerte">{msg}</p>}
        <button className="primaire pleine-largeur" disabled={occupe || !accord || nom.trim().length < 3} onClick={signer}>✍️ Signer le devis</button>
        <p className="sous">La date, l’heure et ton nom sont enregistrés comme preuve de ton accord.</p>
      </div>}
  </div></div>
}
