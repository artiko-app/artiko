# Artiko — gestion d'entreprise du bâtiment (SaaS)

Appli web React + Supabase. Chaque entreprise est isolée (RLS). Deux rôles : **patron** et **salarié**.
Les salariés ne voient jamais les clients, devis, factures ni l'abonnement.

## Modules inclus
Clients · Chantiers (affectation des salariés) · Devis & factures (TVA 20/10/5,5/0 %) · Équipe & invitations par code ·
Heures (modèle feuille papier : statut `déc`/`fait`, validation réservée au patron, verrou après validation) ·
Matériel manquant (notification patron immédiate) · Planning salarié · Abonnement par formule.

## Formules (table `plans`, modifiables)
Toutes les fonctionnalités dans tous les paliers ; seul le nombre de salariés (patron non compris) change. Prix TTC.
| Palier | Mensuel | Annuel (-16 %) |
|---|---|---|
| 1 à 5 salariés | 9 € | 90 € |
| 6 à 20 salariés | 19 € | 190 € |
| 21 à 50 salariés | 39 € | 390 € |
| 51 à 100 / 101 à 250 / 251 à 500 | 69 € / 129 € / 249 € | 690 € / 1 290 € / 2 490 € |

Le palier **suit automatiquement l'effectif** (trigger en base), à la hausse comme à la baisse. Maximum 500 salariés. Essai gratuit de 14 jours sans CB.

## Page d'accueil
Visiteurs non connectés : `/` (page de vente, thème sombre + bleu, essai 14 jours), `/inscription`, `/connexion`. Fichiers : `src/pages/Landing.tsx`, `src/landing.css`.

## Mise en route
1. Créer un projet Supabase vierge, puis exécuter `supabase/migrations/0001_socle.sql` (SQL Editor).
2. `cp .env.example .env` et renseigner l'URL + la clé publique (anon).
3. `npm install && npm run dev`
4. Déploiement : Cloudflare Pages (build `npm run build`, dossier `dist`, variables `VITE_*`).

## Reste à faire (prochaines étapes)
- **Stripe** : créer les 4 prix mensuels, renseigner `plans.stripe_price_id`, ajouter 2 Edge Functions
  (création de session Checkout + webhook qui met à jour `abonnements`). Le bouton « Choisir » est désactivé en attendant.
- PDF des devis/factures + envoi par e-mail (Resend), mentions légales obligatoires, acomptes, situations de travaux.
- Dépôt de documents sur les chantiers (le bucket privé `documents` et les droits existent déjà).
- Photo de ticket repas, récapitulatif mensuel des heures et soldes de congés (tables prêtes).
- Nom de domaine, CGV/CGU, RGPD.

## Version de démonstration
`VITE_DEMO=1 npm run build` produit une version sans serveur : les données sont stockées dans le navigateur
(comptes d'exemple patron et salarié sur la page de connexion). Code : `src/lib/demo.ts`. Pour la vraie version,
ne pas définir `VITE_DEMO` et renseigner `.env` (Supabase).

## Version branchée sur Supabase (v5)
Le fichier `.env` contient l'URL et la clé publique du projet « Application Artiko ». Il n'est PAS envoyé sur GitHub (.gitignore).
Pour Cloudflare Pages, créer les deux variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec ces valeurs.
Après la mise en ligne : Supabase > Authentication > URL Configuration : mettre l'adresse du site dans « Site URL ».

## Connexion Google
Le bouton « Continuer avec Google » utilise Supabase Auth. À configurer une fois :
1. Google Cloud Console > APIs et services > Identifiants > ID client OAuth (application Web).
   URI de redirection autorisée : `https://<ref-projet>.supabase.co/auth/v1/callback`.
2. Supabase > Authentication > Sign In / Providers > Google : activer, coller l'ID client et le secret client.
3. Supabase > Authentication > URL Configuration : Site URL = adresse du site.


## Migrations automatiques

Chaque fichier ajouté dans `supabase/migrations` est appliqué sur la base Artiko par GitHub Actions (`.github/workflows/migrations.yml`).
Mise en place unique : créer les trois secrets listés en tête du fichier, puis lancer le workflow à la main avec `0001 0002 0003` pour marquer les migrations déjà appliquées.

## Facture électronique (Factur-X)

- Migration `0004_facturx.sql` : SIREN / n° TVA / pays du client, option TVA sur les débits, catégorie d'opération (LB / PS / LBPS), copie figée des données vendeur-client-livraison à l'émission.
- Migration `0005_correctif_chantiers_rls.sql` : corrige une boucle infinie dans les règles d'accès des chantiers.
- `src/lib/facturx.ts` : XML CII (profil EN 16931). `src/lib/facturxPdf.ts` : PDF/A-3 avec le XML incorporé (chargé à la demande).
- Artiko ne transmet pas encore les factures à l'administration : il faut raccorder une plateforme agréée (PA).
