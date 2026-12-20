import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSession } from '../lib/session'

const CLE = 'artiko-demarrage-masque'
// Guide de démarrage du patron : disparaît tout seul quand tout est fait (ou s'il le masque).
export default function Demarrage() {
  const { estProprio } = useSession()
  const [etat, setEtat] = useState<boolean[] | null>(null)
  const [masque, setMasque] = useState(() => { try { return localStorage.getItem(CLE) === '1' } catch { return false } })

  useEffect(() => {
    if (!estProprio || masque) return
    ;(async () => {
      const nb = async (t: string, f?: (q: any) => any) => { let q = supabase.from(t).select('id', { count: 'exact', head: true }); if (f) q = f(q); return (await q).count ?? 0 }
      const { data: e } = await supabase.from('entreprises').select('siret').maybeSingle()
      setEtat([!!(e as { siret: string | null } | null)?.siret, (await nb('clients')) > 0, (await nb('chantiers')) > 0, (await nb('membres', q => q.eq('role', 'salarie'))) > 0])
    })()
  }, [estProprio, masque])

  if (!estProprio || masque || !etat || etat.every(Boolean)) return null
  const etapes: [string, string, string][] = [
    ['/entreprise', 'Remplis « Mon entreprise »', 'SIRET, adresse, assurance : ça apparaît sur tes devis et factures.'],
    ['/clients', 'Ajoute ton premier client', 'Un particulier ou un professionnel.'],
    ['/chantiers', 'Crée ton premier chantier', 'Avec son adresse : la météo s’affichera ici.'],
    ['/equipe', 'Invite un salarié', 'Il reçoit un lien pour créer son compte sur son téléphone.'],
  ]
  const fait = etat.filter(Boolean).length
  return <section className="demarrage">
    <header><b>🚀 Pour démarrer</b><span className="sous">{fait} / 4</span>
      <button className="lien" onClick={() => { try { localStorage.setItem(CLE, '1') } catch { /* rien */ } setMasque(true) }}>Masquer</button></header>
    <div className="demarrage-barre"><i style={{ width: `${fait * 25}%` }} /></div>
    {etapes.map(([to, titre, aide], i) => etat[i]
      ? <div key={to} className="etape fait"><span>✔</span><div><b>{titre}</b></div></div>
      : <Link key={to} to={to} className="etape"><span>{i + 1}</span><div><b>{titre}</b><i>{aide}</i></div><em>›</em></Link>)}
  </section>
}
