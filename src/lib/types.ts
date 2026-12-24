export type Role = 'patron' | 'salarie' | 'assistant'
export type Droit = 'chantiers' | 'devis' | 'equipe' | 'heures' | 'absences' | 'materiel' | 'comptabilite'
export interface Plan { code: string; nom: string; min_salaries: number; max_salaries: number; prix_mensuel_cents: number; prix_annuel_cents: number; ordre: number }
export interface Membre { droits?: Droit[]; fonction?: 'ouvrier' | 'chef' | 'interimaire' | 'prestataire'; chef_id?: string | null; equipe_id?: string | null; id: string; entreprise_id: string; user_id: string | null; role: Role; prenom: string; nom: string; email: string | null; poste: string | null; actif: boolean }
export interface Entreprise { id: string; nom: string }
export interface Client { id: string; nom: string; type: string; email: string | null; telephone: string | null; adresse: string | null; code_postal: string | null; ville: string | null; siret: string | null; siren: string | null; tva_numero: string | null; pays: string }
export interface Chantier { id: string; nom: string; statut: string; ville: string | null; client_id: string | null; date_debut: string | null; date_fin: string | null; clients?: { nom: string } | null }
export interface Abonnement { plan_code: string; statut: string; essai_fin: string; periodicite: string }
export interface HeureJour { id: string; jour: string; debut: string | null; fin: string | null; pause_minutes: number; minutes_travaillees: number; repas: boolean; validation: 'dec' | 'fait'; statut_jour: string; membre_id: string; chantier_id: string | null; ticket_chemin?: string | null }
export interface Document {
  id: string; type: 'devis' | 'facture' | 'avoir'; numero: string | null; statut: string; date_emission: string; objet: string | null
  client_id: string | null; chantier_id: string | null; nature: string; date_prestation: string | null; retenue_garantie_pct: number
  autoliquidation: boolean; mention_tva_reduite: string | null; validite_jours: number; delai_execution: string | null
  devis_payant: boolean; document_origine_id: string | null; emis_le: string | null; hash: string | null
  date_echeance: string | null; categorie_operation: 'LB' | 'PS' | 'LBPS'; donnees_facture: DonneesFacture | null
  signature_token?: string | null; signe_nom?: string | null; signe_le?: string | null
  clients?: { nom: string } | null
}
export interface Article { id: string; designation: string; unite: string; prix_unitaire_cents: number; tva_taux: number }
export interface Legal {
  entreprise_id: string; forme_juridique: string | null; capital_cents: number | null; rcs: string | null; regime_tva: 'reel' | 'franchise'
  assureur_decennale: string | null; police_decennale: string | null; zone_decennale: string; iban: string | null; bic: string | null
  conditions_paiement: string; mentions_recouvrement: string; option_debits: boolean; delai_paiement_jours: number
}
export interface Ligne { id?: string; ordre?: number; designation: string; quantite: number; unite: string; prix_unitaire_cents: number; tva_taux: number }

export interface Partie { nom: string; siren: string | null; siret: string | null; tva: string | null; adresse: string | null; code_postal: string | null; ville: string | null; pays: string; email: string | null }
export interface DonneesFacture {
  vendeur: Partie & { regime_tva: 'reel' | 'franchise'; option_debits: boolean; iban: string | null; bic: string | null; conditions_paiement: string | null; mentions_recouvrement: string | null
    forme_juridique: string | null; capital_cents: number | null; rcs: string | null; telephone: string | null }
  client: Partie & { type: string }
  livraison: { adresse: string | null; code_postal: string | null; ville: string | null; pays: string } | null
}

export interface Equipe { id: string; entreprise_id: string; nom: string }
