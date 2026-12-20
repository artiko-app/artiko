import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { configOk, modeDemo, supabase } from './lib/supabase'
import { reinitialiserDemo } from './lib/demo'
import { useSession } from './lib/session'
import Auth from './pages/Auth'
import Landing from './pages/Landing'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import Chantiers from './pages/Chantiers'
import Equipe from './pages/Equipe'
import Devis from './pages/Devis'
import Heures from './pages/Heures'
import Materiel from './pages/Materiel'
import Planning from './pages/Planning'
import Abonnement from './pages/Abonnement'
import Entreprise from './pages/Entreprise'
import Comptabilite from './pages/Comptabilite'

export default function App() {
  const { session, chargement, membre, entreprise, estPatron } = useSession()

  if (!configOk) return (
    <div className="centre"><div className="carte">
      <h1>Artiko</h1>
      <p>Configuration manquante : copiez <code>.env.example</code> en <code>.env</code> et renseignez l'URL et la clé publique Supabase.</p>
    </div></div>
  )
  if (chargement) return <div className="centre">Chargement…</div>
  if (!session) return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/connexion" element={<Auth mode="connexion" />} />
      <Route path="/inscription" element={<Auth mode="inscription" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
  if (!membre || !entreprise) return <Onboarding />

  const liens = estPatron
    ? [['/', 'Tableau de bord'], ['/clients', 'Clients'], ['/chantiers', 'Chantiers'], ['/devis', 'Devis & factures'],
       ['/equipe', 'Équipe'], ['/heures', 'Heures'], ['/materiel', 'Matériel'], ['/comptabilite', 'Comptabilité'], ['/entreprise', 'Mon entreprise'], ['/abonnement', 'Abonnement']]
    : [['/', 'Mon planning'], ['/heures', 'Mes heures'], ['/materiel', 'Matériel manquant']]

  return (
    <>
    {modeDemo && <div className="bandeau-demo">Version de démonstration : les données restent dans ce navigateur. <button className="lien" onClick={reinitialiserDemo}>Réinitialiser</button></div>}
    <div className="app">
      <aside>
        <div className="logo">Artiko</div>
        <div className="ent">{entreprise.nom}</div>
        <nav>{liens.map(([to, nom]) => <NavLink key={to} to={to} end={to === '/'}>{nom}</NavLink>)}</nav>
        <button className="lien" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </aside>
      <main>
        <Routes>
          {estPatron ? <>
            <Route path="/" element={<Dashboard />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/chantiers" element={<Chantiers />} />
            <Route path="/devis" element={<Devis />} />
            <Route path="/equipe" element={<Equipe />} />
            <Route path="/abonnement" element={<Abonnement />} />
            <Route path="/comptabilite" element={<Comptabilite />} />
            <Route path="/entreprise" element={<Entreprise />} />
          </> : <Route path="/" element={<Planning />} />}
          <Route path="/heures" element={<Heures />} />
          <Route path="/materiel" element={<Materiel />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
    </>
  )
}
