import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { configOk, modeDemo, supabase } from '../lib/supabase'
import { PALIERS_PAR_DEFAUT } from '../lib/tarifs'
import Tarifs from '../components/Tarifs'
import type { Plan } from '../lib/types'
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
  return ok ? <img src={`${U}photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1600&q=75`} alt="Chantier de construction vu du ciel avec des ouvriers" onError={() => setOk(false)} /> : null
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

      <section className="lp-hero lp-hero-simple">
        <p className="lp-kicker">POUR LES ENTREPRISES DU BÂTIMENT</p>
        <h1>Gère tes chantiers et ton équipe depuis un seul endroit.</h1>
        <p className="lp-sub">Artiko est un logiciel simple pour les patrons du bâtiment : tu organises tes chantiers, tes salariés les ouvrent sur leur téléphone, et tu vois où ils en sont.</p>
        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
        <p className="lp-note">À partir de {depart}€/mois · Sans carte bancaire · Sans engagement</p>
      </section>

      <section className="lp-bandeau"><HeroPhoto /></section>

      <section className="lp-section">
        <p className="lp-kicker">COMMENT ÇA MARCHE</p>
        <h2>3 étapes, c'est tout.</h2>
        <ol className="lp-etapes lp-etapes-gros">
          {ETAPES.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></li>)}
        </ol>
      </section>

      <section id="outil" className="lp-section">
        <p className="lp-kicker">CE QUE TU Y TROUVES</p>
        <h2>Tout pour tes chantiers, rien de compliqué.</h2>
        <div className="lp-grille">
          {FONCTIONS.map(([i, t, d]) => <article key={t}><span className="lp-ico">{i}</span><h3>{t}</h3><p>{d}</p></article>)}
        </div>
      </section>

      <section className="lp-section lp-vue">
        <p className="lp-kicker">L'APPLI EN IMAGES</p>
        <h2>Voilà à quoi ça ressemble.</h2>

        <h3 className="lp-vue-titre">Sur ordinateur : toi, le patron</h3>
        <div className="lp-vue-grille">
          <Capture f="patron-gerer.png" t="Un chantier, tout au même endroit" d="Tu choisis l'équipe, tu déposes les plans, tu vois l'avancement et les photos." large />
          <Capture f="patron-devis.png" t="Devis et factures" d="Tu transformes un devis en facture en un clic." />
          <Capture f="patron-equipe.png" t="Ton équipe" d="Tu invites tes salariés. Ils ne voient pas tes prix." />
        </div>

        <h3 className="lp-vue-titre">Sur téléphone : tes salariés</h3>
        <div className="lp-vue-tels">
          <Capture f="salarie-accueil.png" t="Mon chantier" d="L'adresse, l'itinéraire, les plans et l'avancement." tel />
          <Capture f="salarie-planning.png" t="Mon planning" d="Les prochains jours et les chantiers à venir." tel />
          <Capture f="salarie-heures.png" t="Mes heures" d="La semaine en quelques touches, envoyée au patron." tel />
        </div>

        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
        <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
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
