import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { configOk, modeDemo, supabase } from './lib/supabase'
import { reinitialiserDemo } from './lib/demo'
import { useSession } from './lib/session'
import Auth from './pages/Auth'
import Signer from './pages/Signer'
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
import type { Droit } from './lib/types'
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
import AdminArtiko from './pages/AdminArtiko'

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
  const { session, chargement, membre, entreprise, estPatron, estProprio, peut } = useSession()
  const [actif, setActif] = useState(true)
  const navigate = useNavigate()
  const lieu = useLocation()
  const [menu, setMenu] = useState(false)
  // Pastilles rouges du patron : demandes d'absence, matériel à traiter, semaines d'heures envoyées
  const [pastilles, setPastilles] = useState<Record<string, number>>({})
  useEffect(() => { setMenu(false) }, [lieu.pathname])
  // à chaque connexion / déconnexion on repart de l'accueil
  useEffect(() => { if (/^\/signer\//.test(window.location.pathname) || (!session && /^\/(rejoindre|installer)/.test(window.location.pathname))) return; navigate('/', { replace: true }) }, [session?.user?.id])
  const [admin, setAdmin] = useState(false)
  useEffect(() => { if (!session) { setAdmin(false); return } supabase.rpc('suis_admin_artiko').then(({ data }) => setAdmin(data === true)) }, [session?.user?.id])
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
    if (!membre || membre.fonction === 'chef') { setChef(undefined); return }
    const q = membre.equipe_id ? supabase.from('membres').select('prenom, nom').eq('equipe_id', membre.equipe_id).eq('fonction', 'chef').eq('actif', true).limit(1)
      : membre.chef_id ? supabase.from('membres').select('prenom, nom').eq('id', membre.chef_id).limit(1) : null
    if (!q) { setChef(undefined); return }
    q.then(({ data }) => { const c = (data as { prenom: string; nom: string }[] | null)?.[0]; setChef(c ? `${c.prenom} ${c.nom}` : undefined) })
  }, [membre?.chef_id, membre?.equipe_id, membre?.fonction])
  const idEnt = entreprise?.id
  useEffect(() => {
    if (!estPatron || !idEnt) { setPastilles({}); return }
    let vivant = true
    const rafraichir = async () => {
      const [a, m, h, av, sg] = await Promise.all([
        supabase.from('absences').select('id').eq('statut', 'demande'),
        supabase.from('materiel_signalements').select('id').eq('traite', false),
        supabase.from('notifications').select('id').eq('lue', false).eq('titre', "Semaine d'heures complète"),
        supabase.from('notifications').select('id').eq('lue', false).like('titre', 'Avancement :%'),
        supabase.from('notifications').select('id').eq('lue', false).like('titre', 'Devis signé :%'),
      ])
      if (!vivant) return
      const p = { '/absences': a.data?.length ?? 0, '/materiel': m.data?.length ?? 0, '/heures': h.data?.length ?? 0, '/chantiers': av.data?.length ?? 0, '/devis': sg.data?.length ?? 0 }
      setPastilles(p)
      try { const t = p['/absences'] + p['/materiel'] + p['/heures'] + p['/chantiers'] + p['/devis']; const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }; if (t > 0) nav.setAppBadge?.(t); else nav.clearAppBadge?.() } catch { /* rien */ }
    }
    rafraichir()
    const t = setInterval(rafraichir, 30000)
    window.addEventListener('focus', rafraichir)
    // Le patron qui ouvre la page Heures a vu les semaines envoyées
    let vu: ReturnType<typeof setTimeout> | undefined
    if (lieu.pathname === '/heures') vu = setTimeout(async () => { await supabase.from('notifications').update({ lue: true }).eq('lue', false).eq('titre', "Semaine d'heures complète"); rafraichir() }, 2500)
    let vuAv: ReturnType<typeof setTimeout> | undefined
    if (lieu.pathname === '/chantiers') vuAv = setTimeout(async () => { await supabase.from('notifications').update({ lue: true }).eq('lue', false).like('titre', 'Avancement :%'); rafraichir() }, 2500)
    let vuSg: ReturnType<typeof setTimeout> | undefined
    if (lieu.pathname === '/devis') vuSg = setTimeout(async () => { await supabase.from('notifications').update({ lue: true }).eq('lue', false).like('titre', 'Devis signé :%'); rafraichir() }, 2500)
    return () => { vivant = false; if (vuSg) clearTimeout(vuSg); if (vuAv) clearTimeout(vuAv); clearInterval(t); window.removeEventListener('focus', rafraichir); if (vu) clearTimeout(vu) }
  }, [estPatron, idEnt, lieu.pathname])
  const totalPastilles = Object.values(pastilles).reduce((a, b) => a + b, 0)
  if (chargement) return <div className="centre">Chargement…</div>
  if (!session && appareilSalarie()) return (
    <Routes>
      <Route path="/rejoindre" element={<Auth mode="inscription" salarie />} />
      <Route path="/signer/:token" element={<Signer />} />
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
      <Route path="/signer/:token" element={<Signer />} />
      <Route path="/installer" element={<GuideInstall />} />
      <Route path="/mentions-legales" element={<Mentions />} />
      <Route path="/confidentialite" element={<Confidentialite />} />
      <Route path="/cgv" element={<Cgv />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
  if (!membre || !entreprise) return <Onboarding />

  const DROIT_DE: Record<string, Droit> = { '/clients': 'devis', '/chantiers': 'chantiers', '/devis': 'devis', '/equipe': 'equipe', '/heures': 'heures', '/absences': 'absences', '/materiel': 'materiel', '/comptabilite': 'comptabilite' }
  const permis = (to: string) => !DROIT_DE[to] ? (estProprio || !['/entreprise', '/abonnement'].includes(to)) : peut(DROIT_DE[to])
  const liens = (estPatron
    ? [['/', 'Tableau de bord'], ['/clients', 'Clients'], ['/chantiers', 'Chantiers'], ['/devis', 'Devis & factures'],
       ['/equipe', 'Équipe'], ['/heures', 'Heures'], ['/absences', 'Absences'], ['/materiel', 'Matériel'], ['/comptabilite', 'Comptabilité'], ['/entreprise', 'Mon entreprise'], ['/abonnement', 'Abonnement']].filter(([to]) => permis(to)).concat(admin ? [['/admin', '🛡️ Admin Artiko']] : [])
    : [['/', 'Ma journée'], ['/planning', 'Mon planning'], ['/heures', 'Mes heures'], ['/absences', 'Mes absences'], ['/materiel', 'Matériel manquant']]) as string[][]
  const garde = (to: string, el: JSX.Element) => <Route path={to} element={!estPatron || permis(to) ? el : <div className="acc-vide"><div>🔒</div><b>Accès non autorisé</b><p className="sous">Demande au patron d’ouvrir cette rubrique pour ton compte.</p></div>} />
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
        <button className="burger" aria-label="Ouvrir le menu" onClick={() => setMenu(true)}>☰{totalPastilles > 0 && <i className="point-rouge" />}</button>
        <b className="logo-a" aria-label="Artiko">A</b><span>{entreprise.nom}</span>
      </header>}
      {estPatron && menu && <div className="voile" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'ouvert' : ''}>
        {estPatron && <button className="fermer" aria-label="Fermer le menu" onClick={() => setMenu(false)}>✕</button>}
        <div className="logo">Artiko</div>
        <div className="ent">{entreprise.nom}</div>
        <nav>{liens.map(([to, nom]) => <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenu(false)}>{nom}{pastilles[to] > 0 && <i className="pastille-rouge" aria-label={`${pastilles[to]} à traiter`}>{pastilles[to]}</i>}</NavLink>)}</nav>
        <div className="pied-legal"><NavLink to="/cgv">CGV</NavLink> · <NavLink to="/confidentialite">Confidentialité</NavLink> · <NavLink to="/mentions-legales">Mentions</NavLink></div>
        <button className="lien" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </aside>
      {estPatron && <nav className="onglets-patron" aria-label="Raccourcis">
        {([['/', '🏠', 'Accueil'], ['/chantiers', '🏗️', 'Chantiers'], ['/devis', '🧾', 'Devis'], ['/equipe', '👥', 'Équipe']] as const).filter(([to]) => permis(to)).map(([to, ic, nom]) => <NavLink key={to} to={to} end={to === '/'}><span>{ic}</span>{nom}{pastilles[to] > 0 && <i className="pastille-rouge coin">{pastilles[to]}</i>}</NavLink>)}
        <button onClick={() => setMenu(true)}><span>☰</span>Menu{totalPastilles > 0 && <i className="pastille-rouge coin">{totalPastilles}</i>}</button>
      </nav>}
      <main>
        {!estPatron && <InstallerAppli />}
        <ActiverNotifications />
        <Routes>
          {estPatron ? <>
            <Route path="/" element={<Dashboard />} />
            {garde('/clients', <Clients />)}
            {garde('/chantiers', <Chantiers />)}
            {garde('/devis', <Devis />)}
            {garde('/equipe', <Equipe />)}
            {garde('/abonnement', <Abonnement />)}
            {garde('/comptabilite', <Comptabilite />)}
            {garde('/entreprise', <Entreprise />)}
            {admin && <Route path="/admin" element={<AdminArtiko />} />}
          </> : <><Route path="/" element={<Journee />} /><Route path="/planning" element={<Planning />} /></>}
          {garde('/heures', <Heures />)}
          {garde('/materiel', <Materiel />)}
          {garde('/absences', <Absences />)}
          <Route path="/signer/:token" element={<Signer />} />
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
