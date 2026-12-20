export type Role = 'patron' | 'salarie'
export interface Plan { code: string; nom: string; min_salaries: number; max_salaries: number; prix_mensuel_cents: number; prix_annuel_cents: number; ordre: number }
export interface Membre { id: string; entreprise_id: string; user_id: string | null; role: Role; prenom: string; nom: string; email: string | null; poste: string | null; actif: boolean }
export interface Entreprise { id: string; nom: string }
export interface Client { id: string; nom: string; type: string; email: string | null; telephone: string | null; ville: string | null }
export interface Chantier { id: string; nom: string; statut: string; ville: string | null; client_id: string | null; date_debut: string | null; date_fin: string | null; clients?: { nom: string } | null }
export interface Abonnement { plan_code: string; statut: string; essai_fin: string; periodicite: string }
export interface HeureJour { id: string; jour: string; debut: string | null; fin: string | null; pause_minutes: number; minutes_travaillees: number; repas: boolean; validation: 'dec' | 'fait'; statut_jour: string; membre_id: string; chantier_id: string | null }
export interface Document { id: string; type: string; numero: string; statut: string; date_emission: string; objet: string | null; clients?: { nom: string } | null }
export interface Ligne { designation: string; quantite: number; unite: string; prix_unitaire_cents: number; tva_taux: number }
