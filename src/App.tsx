import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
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
import { Cgv, Confidentialite, Mentions } from './pages/Legal'
import { useEffect, useState } from 'react'
import Journee from './pages/Journee'
import Absences from './pages/Absences'
import InstallerAppli, { dejaInstallee } from './components/InstallerAppli'
import MenuProfil from './components/MenuProfil'
import ActiverNotifications from './components/ActiverNotifications'
import GuideInstall from './components/GuideInstall'

// Lien d'invitation reçu par mail (/rejoindre?code=…) : on garde le code, même après la connexion Google.
try {
  if (window.location.pathname.startsWith('/rejoindre')) {
    const c = new URLSearchParams(window.location.search).get('code')
    if (c) localStorage.setItem('artiko-code-invitation', c.trim().toLowerCase())
  }
} catch { /* stockage indisponible : le salarié pourra taper son code */ }

// Un téléphone de salarié (appli installée, ou déjà connecté en salarié) ne voit jamais le site vitrine.
const appareilSalarie = () => { try { return dejaInstallee() || localStorage.getItem('artiko-appareil') === 'salarie' } catch { return dejaInstallee() } }

export default function App() {
  const { session, chargement, membre, entreprise, estPatron } = useSession()
  const [actif, setActif] = useState(true)
  const navigate = useNavigate()
  const lieu = useLocation()
  const [menu, setMenu] = useState(false)
  useEffect(() => { setMenu(false) }, [lieu.pathname])
  // à chaque connexion / déconnexion on repart de l'accueil
  useEffect(() => { if (!session && /^\/(rejoindre|installer)/.test(window.location.pathname)) return; navigate('/', { replace: true }) }, [session?.user?.id])
  useEffect(() => {
    if (!entreprise) return
    supabase.rpc('abonnement_actif', { p_entreprise: entreprise.id }).then(({ data }) => setActif(data !== false))
  }, [entreprise?.id])

  if (!configOk) return (
    <div className="centre"><div className="carte">
      <h1>Artiko</h1>
      <p>Configuration manquante : copiez <code>.env.example</code> en <code>.env</code> et renseignez l'URL et la clé publique Supabase.</p>
    </div></div>
  )
  useEffect(() => { if (membre) { try { localStorage.setItem('artiko-appareil', estPatron ? 'patron' : 'salarie') } catch { /* rien */ } } }, [membre?.id, estPatron])
  const [chef, setChef] = useState<string>()
  useEffect(() => {
    if (!membre?.chef_id) { setChef(undefined); return }
    supabase.from('membres').select('prenom, nom').eq('id', membre.chef_id).maybeSingle().then(({ data }) => setChef(data ? `${(data as { prenom: string }).prenom} ${(data as { nom: string }).nom}` : undefined))
  }, [membre?.chef_id])
  if (chargement) return <div className="centre">Chargement…</div>
  if (!session && appareilSalarie()) return (
    <Routes>
      <Route path="/rejoindre" element={<Auth mode="inscription" salarie />} />
      <Route path="/installer" element={<GuideInstall retour="/" />} />
      <Route path="/mentions-legales" element={<Mentions />} />
      <Route path="/confidentialite" element={<Confidentialite />} />
      <Route path="/cgv" element={<Cgv />} />
      <Route path="*" element={<Auth mode="connexion" appli />} />
    </Routes>
  )
  if (!session) return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/connexion" element={<Auth mode="connexion" />} />
      <Route path="/inscription" element={<Auth mode="inscription" />} />
      <Route path="/rejoindre" element={<Auth mode="inscription" salarie />} />
      <Route path="/installer" element={<GuideInstall />} />
      <Route path="/mentions-legales" element={<Mentions />} />
      <Route path="/confidentialite" element={<Confidentialite />} />
      <Route path="/cgv" element={<Cgv />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
  if (!membre || !entreprise) return <Onboarding />

  const liens = estPatron
    ? [['/', 'Tableau de bord'], ['/clients', 'Clients'], ['/chantiers', 'Chantiers'], ['/devis', 'Devis & factures'],
       ['/equipe', 'Équipe'], ['/heures', 'Heures'], ['/absences', 'Absences'], ['/materiel', 'Matériel'], ['/comptabilite', 'Comptabilité'], ['/entreprise', 'Mon entreprise'], ['/abonnement', 'Abonnement']]
    : [['/', 'Ma journée'], ['/planning', 'Mon planning'], ['/heures', 'Mes heures'], ['/absences', 'Mes absences'], ['/materiel', 'Matériel manquant']]
  const onglets: [string, string, string][] = [['/', '🏠', 'Accueil'], ['/planning', '📅', 'Planning'], ['/heures', '⏱️', 'Heures'], ['/absences', '🌴', 'Absences'], ['/materiel', '🧰', 'Matériel']]

  return (
    <>
    {modeDemo && <div className="bandeau-demo">Version de démonstration : les données restent dans ce navigateur. <button className="lien" onClick={reinitialiserDemo}>Réinitialiser</button></div>}
    {!actif && <div className="bandeau-lecture">Essai terminé ou abonnement inactif : votre espace est en lecture seule. {estPatron ? <NavLink to="/abonnement">Choisir un abonnement</NavLink> : 'Prévenez votre patron.'}</div>}
    <div className={'app' + (estPatron ? '' : ' app-salarie')}>
      {!estPatron && <header className="haut-appli">
        {lieu.pathname !== '/' && <button className="retour" aria-label="Retour" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>←</button>}
        <b className="logo-a" aria-label="Artiko">A</b><span>{entreprise.nom}</span>
        <MenuProfil membre={membre} entreprise={entreprise.nom} chef={chef} />
      </header>}
      {estPatron && <header className="haut-patron">
        <button className="burger" aria-label="Ouvrir le menu" onClick={() => setMenu(true)}>☰</button>
        <b className="logo-a" aria-label="Artiko">A</b><span>{entreprise.nom}</span>
      </header>}
      {estPatron && menu && <div className="voile" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'ouvert' : ''}>
        {estPatron && <button className="fermer" aria-label="Fermer le menu" onClick={() => setMenu(false)}>✕</button>}
        <div className="logo">Artiko</div>
        <div className="ent">{entreprise.nom}</div>
        <nav>{liens.map(([to, nom]) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenu(false)}>{nom}</NavLink>)}</nav>
        <div className="pied-legal"><NavLink to="/cgv">CGV</NavLink> · <NavLink to="/confidentialite">Confidentialité</NavLink> · <NavLink to="/mentions-legales">Mentions</NavLink></div>
        <button className="lien" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </aside>
      {estPatron && <nav className="onglets-patron" aria-label="Raccourcis">
        {([['/', '🏠', 'Accueil'], ['/chantiers', '🏗️', 'Chantiers'], ['/devis', '🧾', 'Devis'], ['/equipe', '👥', 'Équipe']] as const).map(([to, ic, nom]) => <NavLink key={to} to={to} end={to === '/'}><span>{ic}</span>{nom}</NavLink>)}
        <button onClick={() => setMenu(true)}><span>☰</span>Menu</button>
      </nav>}
      <main>
        {!estPatron && <InstallerAppli />}
        <ActiverNotifications />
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
          </> : <><Route path="/" element={<Journee />} /><Route path="/planning" element={<Planning />} /></>}
          <Route path="/heures" element={<Heures />} />
          <Route path="/materiel" element={<Materiel />} />
          <Route path="/absences" element={<Absences />} />
          <Route path="/installer" element={<GuideInstall retour="/" />} />
          <Route path="/mentions-legales" element={<Mentions />} />
          <Route path="/confidentialite" element={<Confidentialite />} />
          <Route path="/cgv" element={<Cgv />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      {!estPatron && <nav className="onglets">{onglets.map(([to, ico, nom]) => <NavLink key={to} to={to} end={to === '/'}><span>{ico}</span>{nom}</NavLink>)}</nav>}
    </div>
    </>
  )
}
