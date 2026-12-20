import { supabase } from './supabase'
import type { Entree } from './facturx'
import type { Client, DonneesFacture, Document, Legal, Ligne } from './types'

const chiffres = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '')
const neuf = (s: string | null | undefined) => (chiffres(s).length >= 9 ? chiffres(s).slice(0, 9) : null)

/** Charge tout ce qu'il faut pour produire la facture électronique d'un document.
 *  Document émis après la migration 0004 : on prend la COPIE FIGÉE (donnees_facture).
 *  Brouillon ou ancien document : on reconstitue depuis les données actuelles (même logique que la base). */
export async function chargerEntree(doc: Document): Promise<Entree> {
  const eid = (doc as unknown as { entreprise_id: string }).entreprise_id
  const [e, lg, cl, li, ch, orig] = await Promise.all([
    supabase.from('entreprises').select('*').eq('id', eid).single(),
    supabase.from('entreprise_legal').select('*').eq('entreprise_id', eid).maybeSingle(),
    doc.client_id ? supabase.from('clients').select('*').eq('id', doc.client_id).single() : Promise.resolve({ data: null }),
    supabase.from('document_lignes').select('*').eq('document_id', doc.id).order('ordre'),
    doc.chantier_id ? supabase.from('chantiers').select('*').eq('id', doc.chantier_id).single() : Promise.resolve({ data: null }),
    doc.document_origine_id ? supabase.from('documents').select('numero, date_emission').eq('id', doc.document_origine_id).single() : Promise.resolve({ data: null }),
  ])
  const ent = (e.data ?? {}) as Record<string, string | null>, legal = (lg.data ?? {}) as Partial<Legal>
  const c = (cl.data ?? {}) as Partial<Client>, chantier = ch.data as { adresse: string | null; code_postal: string | null; ville: string | null } | null
  const live: DonneesFacture = {
    vendeur: { nom: ent.nom ?? '', siret: ent.siret ?? null, siren: neuf(ent.siret), tva: ent.tva_numero ?? null, adresse: ent.adresse ?? null, code_postal: ent.code_postal ?? null,
      ville: ent.ville ?? null, pays: 'FR', email: ent.email ?? null, telephone: ent.telephone ?? null, forme_juridique: legal.forme_juridique ?? null, capital_cents: legal.capital_cents ?? null,
      rcs: legal.rcs ?? null, regime_tva: legal.regime_tva ?? 'reel', option_debits: !!legal.option_debits, iban: legal.iban ?? null, bic: legal.bic ?? null,
      conditions_paiement: legal.conditions_paiement ?? null, mentions_recouvrement: legal.mentions_recouvrement ?? null },
    client: { nom: c.nom ?? '', type: c.type ?? 'particulier', siren: neuf(c.siren) ?? neuf(c.siret), siret: c.siret ?? null, tva: c.tva_numero ?? null, adresse: c.adresse ?? null,
      code_postal: c.code_postal ?? null, ville: c.ville ?? null, pays: c.pays ?? 'FR', email: c.email ?? null },
    livraison: chantier?.adresse && (chantier.adresse !== c.adresse || chantier.code_postal !== c.code_postal || chantier.ville !== c.ville)
      ? { adresse: chantier.adresse, code_postal: chantier.code_postal, ville: chantier.ville, pays: 'FR' } : null,
  }
  const origine = orig.data ? { numero: (orig.data as { numero: string }).numero, date: (orig.data as { date_emission: string }).date_emission } : null
  return { doc, lignes: (li.data ?? []) as Ligne[], donnees: doc.donnees_facture ?? live, origine }
}
