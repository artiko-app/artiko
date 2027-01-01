import { CREDITS_PHOTOS } from '../lib/creditsPhotos'
import { Link } from 'react-router-dom'
import { HEBERGEURS, SOCIETE } from '../lib/societe'

const v = (x: string) => x || <em className="aco">à compléter</em>

function Cadre({ titre, children }: { titre: string; children: React.ReactNode }) {
  return <div className="legal">
    <p><Link to="/">← Retour</Link></p>
    <h1>{titre}</h1>
    <p className="sous">Dernière mise à jour : {SOCIETE.derniereMiseAJour}. Texte à faire relire par un juriste avant la mise en vente.</p>
    {children}
  </div>
}

export function Mentions() {
  return <Cadre titre="Mentions légales">
    <h2>Éditeur du site</h2>
    <p>Le site et l'application {SOCIETE.nom} sont édités par <b>{SOCIETE.exploitant}</b>, {SOCIETE.forme.toLowerCase()}, sous le nom commercial {SOCIETE.nom}.<br />
      SIREN : {SOCIETE.siren} · SIRET : {SOCIETE.siret}<br />Adresse : {v(SOCIETE.adresse)}<br />
      {SOCIETE.tva}<br />Directeur de la publication : {SOCIETE.directeur}<br />
      Site : {SOCIETE.site}<br />Contact : {SOCIETE.email}</p>
    <h2>Hébergeurs</h2>
    <ul>{HEBERGEURS.map(h => <li key={h.nom}><b>{h.nom}</b> : {h.role}. {h.adresse}.</li>)}</ul>
    <h2>Crédits photos</h2>
    <p>Les photos du matériel viennent de Wikimedia Commons, sous licence libre.</p>
    <ul>{CREDITS_PHOTOS.map(c => <li key={c.id}>{c.titre} — {c.auteur} — {c.licence} — <a href={c.page} target="_blank" rel="noreferrer">source</a></li>)}</ul>
  </Cadre>
}

export function Confidentialite() {
  return <Cadre titre="Politique de confidentialité">
    <p>Artiko traite des données pour le compte des entreprises clientes. Chaque entreprise cliente est responsable de traitement ; Artiko agit comme sous-traitant.</p>
    <h2>Données traitées</h2>
    <p>Identité et e-mail des utilisateurs, heures de travail, chantiers, clients, devis, factures et avoirs saisis par l'entreprise.</p>
    <h2>Pourquoi</h2>
    <p>Pour fournir le service. Artiko ne revend aucune donnée et n'affiche aucune publicité.</p>
    <h2>Destinataires</h2>
    <p>Hébergement : Cloudflare et Supabase. Envoi des e-mails automatiques : Resend. Paiement des abonnements : Stripe. Connexion avec Google : Google, si l'utilisateur choisit ce mode de connexion.</p>
    <h2>Durée de conservation</h2>
    <p>Les données sont conservées pendant l'abonnement, puis 90 jours après sa fin. Les factures émises sont conservées 10 ans, durée légale.</p>
    <h2>Vos droits</h2>
    <p>Accès, rectification, suppression, limitation et portabilité : écrivez à {v(SOCIETE.email)}. Vous pouvez saisir la CNIL (cnil.fr).</p>
    <h2>Cookies</h2>
    <p>Artiko n'utilise aucun traceur publicitaire ni mesure d'audience tierce.</p>
  </Cadre>
}

export function Cgv() {
  return <Cadre titre="Conditions générales de vente et d'utilisation">
    <p>Ces conditions s'appliquent aux professionnels qui utilisent Artiko. Elles lient {SOCIETE.nom} ({SOCIETE.exploitant}, {SOCIETE.forme.toLowerCase()}, SIREN {SOCIETE.siren}) et l'entreprise cliente.</p>
    <h2>1. Service</h2><p>Application web de gestion d'entreprise du bâtiment : chantiers, équipe, heures, devis, factures, exports.</p>
    <h2>2. Essai gratuit</h2><p>14 jours sans carte bancaire. Ensuite, l'espace passe en lecture seule tant qu'aucun abonnement n'est souscrit. Les données restent visibles et exportables.</p>
    <h2>3. Prix</h2><p>Le prix mensuel dépend du nombre de salariés actifs : 1 à 5, 6 à 20, 21 à 50, puis paliers supérieurs jusqu'à 500. Toutes les fonctions sont incluses. Le palier s'ajuste automatiquement.</p>
    <h2>4. Paiement et résiliation</h2><p>Paiement mensuel ou annuel via Stripe. Résiliation à tout moment depuis le compte, avec effet à la fin de la période payée.</p>
    <h2>5. Données</h2><p>Le client reste propriétaire de ses données et peut les exporter à tout moment. Voir la politique de confidentialité.</p>
    <h2>6. Responsabilité du client</h2><p>Le client reste responsable de l'exactitude de ses devis, factures, heures et mentions légales. Artiko est un outil et ne donne aucun conseil juridique, fiscal, comptable ou social.</p>
    <h2>7. Responsabilité d'Artiko</h2><p>Limitée aux dommages directs et plafonnée au montant payé sur les 12 derniers mois. Accès au service sans garantie de disponibilité totale.</p>
    <h2>8. Droit applicable</h2><p>Droit français. Les tribunaux du ressort de Nantes sont compétents, sauf règle impérative contraire.</p>
  </Cadre>
}
