import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { configOk, modeDemo, supabase } from '../lib/supabase'
import { PALIERS_PAR_DEFAUT } from '../lib/tarifs'
import Tarifs from '../components/Tarifs'
import type { Plan } from '../lib/types'
import '../landing.css'

const FONCTIONS = [
  ['Chantiers sous contrôle', 'Chaque chantier avec son client, son adresse, son statut et les salariés affectés. Tu vois tout en un coup d\'œil.'],
  ['Devis et factures', 'Lignes, quantités, TVA à 20 %, 10 %, 5,5 % ou 0 %. Les totaux se calculent tout seuls, la numérotation aussi.'],
  ['Les heures de tes salariés', 'Ils saisissent leur semaine depuis leur téléphone : début, fin, pause, repas. Tu valides, et une journée validée ne bouge plus.'],
  ['Le matériel manquant, tout de suite', 'Un salarié signale ce qui manque sur le chantier, tu reçois la notification immédiatement.'],
  ['Un espace pour chaque salarié', 'Il voit son planning et ses chantiers. Jamais tes devis, tes factures ni tes prix.'],
  ['Une équipe invitée en 10 secondes', 'Tu crées la fiche, tu donnes un code. Pas de compte à configurer à leur place.'],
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
        <p className="lp-kicker">LE LOGICIEL DES ENTREPRISES DU BÂTIMENT</p>
        <h1>Gère ton entreprise du bâtiment depuis un seul endroit.</h1>
        <p className="lp-sub">Chantiers, équipe, heures, matériel, devis et factures. Tu paies selon le nombre de salariés, pas selon les fonctionnalités.</p>
        <div className="lp-cta"><Link className="lp-btn" to="/inscription">Essaie 14 jours gratuitement →</Link></div>
        <p className="lp-note">À partir de {depart}€/mois, sans CB.</p>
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
