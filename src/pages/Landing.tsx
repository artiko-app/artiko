import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { configOk, modeDemo, supabase } from '../lib/supabase'
import { PALIERS_PAR_DEFAUT } from '../lib/tarifs'
import Tarifs from '../components/Tarifs'
import type { Plan } from '../lib/types'
import '../landing.css'

/** Affiche une vraie photo si elle existe dans /photos, sinon une capture de l'appli. */
const U = 'https://images.unsplash.com/'

function Visuel({ photo, capture, alt, classe }: { photo: string; capture: string; alt: string; classe?: string }) {
  const [ok, setOk] = useState(true)
  return ok
    ? <img className={'lp-photo ' + (classe ?? '')} src={photo.startsWith('http') ? photo : `${import.meta.env.BASE_URL}photos/${photo}`} alt={alt} loading="lazy" onError={() => setOk(false)} />
    : <img className={'lp-capture ' + (classe ?? '')} src={`${import.meta.env.BASE_URL}captures/${capture}`} alt={alt} loading="lazy" />
}

const FONCTIONS = [
  ['Chantiers sous contrôle', 'Chaque chantier avec son client, son adresse, son statut, son équipe et son avancement en pourcentage. Tu vois tout en un coup d\'œil.'],
  ['Les plans dans la poche de tes gars', 'Tu déposes un plan, tu choisis l\'équipe. Chaque salarié affecté le télécharge sur son téléphone, avec l\'adresse et l\'itinéraire.'],
  ['Photos et avancement depuis le chantier', 'Ton salarié indique où il en est et envoie des photos. Tu reçois l\'info sans passer un coup de fil.'],
  ['Devis et factures', 'Lignes, quantités, TVA à 20 %, 10 %, 5,5 % ou 0 %. Totaux et numérotation automatiques, PDF Factur-X téléchargeable.'],
  ['Heures, absences et matériel', 'Les heures se saisissent depuis le téléphone, les congés se demandent en deux clics, le matériel manquant arrive en notification.'],
  ['Une équipe invitée en 10 secondes', 'Tu crées la fiche, tu envoies un code par SMS ou WhatsApp. Le salarié ne voit jamais tes devis, tes factures ni tes prix.'],
]
const ETAPES = [
  ['Tu crées ton espace', 'Une adresse e-mail et le nom de ton entreprise. 14 jours gratuits, sans carte bancaire.'],
  ['Tu ajoutes tes clients et tes salariés', 'Chacun reçoit un code d\'invitation et accède à son propre espace.'],
  ['Tu pilotes tes chantiers', 'Planning, heures, matériel, devis et factures au même endroit.'],
]
const FAQ = [
  ['Faut-il une carte bancaire pour l\'essai ?', 'Non. Les 14 jours d\'essai sont gratuits et sans carte bancaire.'],
  ['Comment est calculé le prix ?', 'Uniquement selon le nombre de salariés actifs (toi non compris). Toutes les fonctionnalités sont dans tous les paliers.'],
  ['Que se passe-t-il quand j\'embauche ?', 'Le palier s\'ajuste tout seul quand ton effectif change, à la hausse comme à la baisse.'],
  ['Mes salariés peuvent-ils voir mes devis et mes prix ?', 'Non. Les devis, les factures, les clients et l\'abonnement sont réservés au patron.'],
  ['Mes données sont-elles séparées de celles des autres entreprises ?', 'Oui. Chaque entreprise est isolée au niveau de la base de données.'],
  ['Y a-t-il un engagement ?', 'Non. Tu peux changer de palier ou arrêter quand tu veux.'],
]

function HeroPhoto() {
  const [ok, setOk] = useState(true)
  return ok ? <img src={`${U}photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1800&q=70`} alt="" onError={() => setOk(false)} /> : null
}

export default function Landing() {
  const [plans, setPlans] = useState<Plan[]>(PALIERS_PAR_DEFAUT)
  useEffect(() => {
    if (!configOk) return
    supabase.from('plans').select('*').eq('actif', true).order('ordre').then(({ data }) => {
      if (data?.length) setPlans((data as Plan[]).slice(0, 3))
    })
  }, [])
  const depart = Math.round(plans[0].prix_mensuel_cents / 100)

  return (
    <div className="lp">
      <header className="lp-nav">
        <b className="lp-logo">Artiko</b>
        <nav><a href="#outil">L'outil</a><a href="#tarifs">Tarifs</a><a href="#faq">FAQ</a><Link to="/connexion">Connexion</Link></nav>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-fond"><HeroPhoto /></div>
        <div className="lp-hero-texte">
          <p className="lp-kicker">LE LOGICIEL DES ENTREPRISES DU BÂTIMENT</p>
          <h1>Ton bureau et tes chantiers, enfin au même endroit.</h1>
          <p className="lp-sub">Tu prépares tout depuis ton ordinateur : chantiers, équipe, plans, devis et factures. Tes salariés ont tout dans leur poche : adresse, plans, avancement. Tu paies selon le nombre de salariés, pas selon les fonctionnalités.</p>
          <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
          <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
        </div>
        <div className="lp-appareils">
          <img className="lp-ecran" src={`${import.meta.env.BASE_URL}captures/patron-chantiers.png`} alt="Artiko sur ordinateur : la liste des chantiers avec leur avancement" />
          <img className="lp-tel" src={`${import.meta.env.BASE_URL}captures/salarie-accueil.png`} alt="Artiko sur téléphone : le chantier du salarié avec l'adresse, l'itinéraire et l'avancement" />
        </div>
      </section>

      <section className="lp-section lp-duo">
        <p className="lp-kicker">DU BUREAU AU CHANTIER</p>
        <h2>Tu prépares. Ils exécutent.</h2>
        <div className="lp-duo-grille">
          <figure>
            <Visuel photo={`${U}photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=70`} capture="patron-chantiers.png" alt="Un chef d'entreprise gère ses chantiers sur son ordinateur" />
            <figcaption><h3>Toi, au bureau</h3><p>Tu crées le chantier, tu choisis l'équipe, tu déposes les plans et tu suis l'avancement en temps réel.</p></figcaption>
          </figure>
          <figure>
            <Visuel photo={`${U}photo-1694521787162-5373b598945c?auto=format&fit=crop&w=1200&q=70`} capture="salarie-accueil.png" alt="Une équipe sur un chantier de construction" classe="lp-vertical" />
            <figcaption><h3>Eux, sur le chantier</h3><p>Ils ouvrent l'appli sur leur téléphone : adresse, itinéraire, plans à télécharger. Ils indiquent où ils en sont et envoient des photos.</p></figcaption>
          </figure>
        </div>
      </section>

      <section id="outil" className="lp-section">
        <p className="lp-kicker">L'OUTIL</p>
        <h2>Ce que tu fais avec Artiko</h2>
        <div className="lp-grille">
          {FONCTIONS.map(([t, d]) => <article key={t}><h3>{t}</h3><p>{d}</p></article>)}
        </div>
        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
        <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
      </section>

      <section className="lp-section">
        <p className="lp-kicker">POUR COMMENCER</p>
        <h2>Prêt en quelques minutes.</h2>
        <ol className="lp-etapes">
          {ETAPES.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></li>)}
        </ol>
      </section>

      <section id="tarifs" className="lp-section lp-tarifs">
        <div>
          <p className="lp-kicker">LES TARIFS</p>
          <h2>Tu paies selon le nombre de salariés que tu as.</h2>
          <p className="lp-sub">Toutes les fonctionnalités sont dans tous les plans. Seul le nombre de salariés change.</p>
          <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
          <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
        </div>
        <div>
          <Tarifs plans={plans} />
          <p className="lp-note">Tu changes de palier quand tu embauches. Le changement est immédiat, sans engagement. Au-delà de 50 salariés, les paliers continuent jusqu'à 500 dans l'app.</p>
        </div>
      </section>

      <section id="faq" className="lp-section">
        <p className="lp-kicker">FAQ</p>
        <h2>Questions fréquentes</h2>
        <div className="lp-faq">{FAQ.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>
      </section>

      <section className="lp-section lp-final">
        <h2>Essaie 14 jours, sans carte bancaire.</h2>
        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Créer mon espace →</Link><Link className="lp-btn lp-sec" to="/connexion">Me connecter</Link></div>
      </section>

      <footer className="lp-footer"><b className="lp-logo">Artiko</b><span>© 2026 Artiko · <Link to="/cgv">CGV</Link> · <Link to="/confidentialite">Confidentialité</Link> · <Link to="/mentions-legales">Mentions légales</Link></span></footer>
    </div>
  )
}
