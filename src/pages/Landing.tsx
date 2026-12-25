import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { configOk, modeDemo, supabase } from '../lib/supabase'
import { PALIERS_PAR_DEFAUT } from '../lib/tarifs'
import Tarifs from '../components/Tarifs'
import type { Plan } from '../lib/types'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import '../landing.css'

const U = 'https://images.unsplash.com/'

function Capture({ f, t, d, large, tel }: { f: string; t: string; d: string; large?: boolean; tel?: boolean }) {
  return (
    <figure className={(large ? 'lp-large ' : '') + (tel ? 'lp-tel-fig' : '')}>
      <img src={`${import.meta.env.BASE_URL}captures/${f}`} alt={t} loading="lazy" />
      <figcaption><b>{t}</b><span>{d}</span></figcaption>
    </figure>
  )
}

const FONCTIONS = [
  ['🏗️', 'Chantiers', 'Client, adresse, équipe et avancement en pourcentage, pour chaque chantier.'],
  ['📐', 'Plans', 'Tu déposes un plan, tu choisis l\'équipe, elle le télécharge sur son téléphone.'],
  ['📸', 'Photos et vidéos', 'Tes salariés envoient des photos du chantier. Tu les vois tout de suite.'],
  ['🧾', 'Devis et factures', 'TVA, totaux et numéros automatiques. PDF Factur-X prêt à envoyer.'],
  ['🕒', 'Heures et absences', 'Les heures se saisissent au téléphone, les congés se demandent en deux clics.'],
  ['👷', 'Équipe', 'Tu invites un salarié par code. Il ne voit jamais tes devis ni tes prix.'],
]
const ETAPES = [
  ['Tu crées ton chantier', 'Nom, adresse, client. Tu choisis les salariés qui y travaillent et tu ajoutes les plans.'],
  ['Ton équipe l\'ouvre sur son téléphone', 'Adresse, itinéraire, plans à télécharger. Rien à installer : ça marche dans le navigateur.'],
  ['Tu vois où ça en est', 'Ils indiquent l\'avancement et envoient des photos. Toi, tu suis tout depuis ton bureau.'],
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
  return ok ? <img src={`${U}photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=2000&q=70`} alt="Chantier de construction vu du ciel avec des ouvriers" onError={() => setOk(false)} /> : null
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

      <section className="lpx-hero">
        <div className="lpx-hero-texte">
          <h1>Tes chantiers, ton équipe et tes plans. Au même endroit.</h1>
          <p>Artiko est le logiciel des patrons du bâtiment. Tu prépares le chantier au bureau, tes gars le retrouvent sur leur téléphone : adresse, plans, avancement.</p>
          <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement</Link><a className="lpx-lien" href="#etapes">Voir comment ça marche</a></div>
          <p className="lp-note">À partir de {depart}€/mois. Sans carte bancaire, sans engagement.</p>
        </div>
        <div className="lpx-hero-visuel">
          <img className="lpx-tel-hero" src={`${import.meta.env.BASE_URL}captures/salarie-accueil.png`} alt="Artiko sur téléphone : le chantier du jour d'un salarié" />
        </div>
      </section>

      <section className="lpx-metiers" aria-label="Pour quels métiers">
        {['Maçons', 'Plombiers', 'Électriciens', 'Plaquistes', 'Couvreurs', 'Peintres', 'Carreleurs', 'Menuisiers'].map(m => <span key={m}>{m}</span>)}
      </section>

      <section id="etapes" className="lpx-etape">
        <div className="lpx-etape-texte">
          <span className="lpx-num">1</span>
          <h2>Tu crées le chantier</h2>
          <p>Nom, adresse, client. Tu choisis qui y travaille et tu déposes les plans. Chaque chantier a sa photo, son équipe et son avancement.</p>
        </div>
        <img className="lpx-ecran" src={`${import.meta.env.BASE_URL}captures/patron-gerer.png`} alt="Un chantier ouvert : équipe, plans, avancement et photos" loading="lazy" />
      </section>

      <section className="lpx-etape lpx-inverse">
        <div className="lpx-etape-texte">
          <span className="lpx-num">2</span>
          <h2>Ton équipe l'ouvre sur son téléphone</h2>
          <p>L'adresse, l'itinéraire, les plans à télécharger. Rien à installer : ça marche dans le navigateur, et on peut l'ajouter à l'écran d'accueil.</p>
        </div>
        <div className="lpx-tels">
          <img src={`${import.meta.env.BASE_URL}captures/salarie-accueil.png`} alt="Le chantier du jour sur téléphone" loading="lazy" />
          <img src={`${import.meta.env.BASE_URL}captures/salarie-planning.png`} alt="Le planning sur téléphone" loading="lazy" />
        </div>
      </section>

      <section className="lpx-etape">
        <div className="lpx-etape-texte">
          <span className="lpx-num">3</span>
          <h2>Tu vois où ça en est</h2>
          <p>Ils indiquent l'avancement et envoient des photos. Tu suis tous tes chantiers d'un coup d'œil, sans passer un coup de fil.</p>
        </div>
        <img className="lpx-ecran" src={`${import.meta.env.BASE_URL}captures/patron-chantiers.png`} alt="La liste des chantiers avec leur avancement" loading="lazy" />
      </section>

      <section className="lpx-banniere"><HeroPhoto /><div><h2>Moins d'appels, moins de papiers, plus de chantiers terminés.</h2></div></section>

      <section className="lpx-etape lpx-inverse">
        <div className="lpx-etape-texte">
          <h2>Chefs d'équipe, salariés, intérimaires</h2>
          <p>Tu composes tes équipes : un chef d'équipe, ses salariés, ses intérimaires. Chacun ne voit que ses chantiers. Personne d'autre que toi ne voit tes devis et tes prix.</p>
        </div>
        <img className="lpx-ecran" src={`${import.meta.env.BASE_URL}captures/patron-equipe.png`} alt="Les équipes : chefs d'équipe, salariés et intérimaires" loading="lazy" />
      </section>

      <section id="outil" className="lpx-liste">
        <h2>Et aussi, dans le même outil</h2>
        <div>
          {FONCTIONS.map(([, t, d]) => <article key={t}><h3>{t}</h3><p>{d}</p></article>)}
        </div>
        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement</Link></div>
      </section>

      <section id="tarifs" className="lp-section lp-tarifs">
        <div>
          <p className="lp-kicker">LES TARIFS</p>
          <h2>Tu paies selon le nombre de salariés que tu as.</h2>
          <p className="lp-sub">Toutes les fonctionnalités sont dans tous les plans. Seul le nombre de salariés change.</p>
          <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
          <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
          <p className="lp-lancement"><b>Offre de lancement :</b> tarifs 9 / 19 / 39 € par mois garantis à vie pour les 20 premières entreprises, selon leur nombre de salariés. <a href="mailto:contact@artikoapp.fr?subject=Offre%20de%20lancement%20Artiko">Écris-nous pour la réserver.</a></p>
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
