// Génération du XML Factur-X (profil EN 16931) = UN/CEFACT CII D16B, norme européenne EN 16931.
// Ce XML est celui qui est incorporé dans le PDF Factur-X. Il est construit à partir de la COPIE FIGÉE
// des données prise à l'émission (documents.donnees_facture), pour qu'une facture émise ne change plus.
import { calcul } from './documents'
import type { DonneesFacture, Document, Legal, Ligne } from './types'

export const PROFIL_EN16931 = 'urn:cen.eu:en16931:2017'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const eur = (c: number) => (c / 100).toFixed(2)
const date102 = (iso: string) => iso.slice(0, 10).replace(/-/g, '')
const nb = (n: number) => String(+n.toFixed(4))
const txt = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()
const iban = (s: string) => s.replace(/\s+/g, '').toUpperCase()

// UN/ECE Recommandation 20
const UNITES: Record<string, string> = { u: 'C62', un: 'C62', pce: 'C62', pièce: 'C62', ens: 'C62', ensemble: 'C62', forfait: 'C62', ft: 'C62',
  m: 'MTR', ml: 'MTR', 'm²': 'MTK', m2: 'MTK', 'm³': 'MTQ', m3: 'MTQ', h: 'HUR', heure: 'HUR', j: 'DAY', jour: 'DAY', kg: 'KGM', t: 'TNE', l: 'LTR' }
export const codeUnite = (u: string) => UNITES[txt(u).toLowerCase()] ?? 'C62'

const TYPE_CODE: Record<string, string> = { facture: '380', avoir: '381' }
const BAR = (client: { type: string }) => (client.type === 'professionnel' ? 'B2B' : 'B2C')
const CADRE: Record<string, string> = { PS: 'S1', LB: 'B1', LBPS: 'M1' }

export interface Entree {
  doc: Pick<Document, 'type' | 'nature' | 'numero' | 'date_emission' | 'date_echeance' | 'date_prestation' | 'autoliquidation' | 'retenue_garantie_pct' | 'categorie_operation' | 'mention_tva_reduite'>
  lignes: Pick<Ligne, 'designation' | 'quantite' | 'unite' | 'prix_unitaire_cents' | 'tva_taux'>[]
  donnees: DonneesFacture
  origine?: { numero: string; date: string } | null   // facture d'origine d'un avoir (BT-25 / BT-26)
}

/** Ce qui manque pour que la facture soit acceptée par une plateforme agréée. Vide = prête. */
export function manques(e: Entree): string[] {
  const m: string[] = []; const { vendeur: v, client: c } = e.donnees
  if (!v.siren) m.push('SIREN de l\'entreprise (SIRET dans « Mon entreprise »)')
  if (!v.adresse || !v.code_postal || !v.ville) m.push('adresse complète de l\'entreprise')
  if (v.regime_tva !== 'franchise' && !v.tva) m.push('n° de TVA de l\'entreprise')
  if (!c.adresse || !c.code_postal || !c.ville) m.push('adresse complète du client')
  if (c.type === 'professionnel' && !c.siren) m.push('SIREN du client')
  if (e.doc.autoliquidation && !c.siren && !c.tva) m.push('SIREN ou n° de TVA du client (autoliquidation)')
  if (e.doc.type === 'avoir' && !e.origine) m.push('facture d\'origine de l\'avoir')
  if (!e.lignes.length) m.push('lignes')
  return m
}

function partie(p: DonneesFacture['vendeur'] | DonneesFacture['client'], vendeur: boolean, franchise = false) {
  let x = `<ram:Name>${esc(txt(p.nom))}</ram:Name>`
  if (p.siren) x += `<ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">${esc(p.siren)}</ram:ID></ram:SpecifiedLegalOrganization>`
  x += `<ram:PostalTradeAddress>${p.code_postal ? `<ram:PostcodeCode>${esc(txt(p.code_postal))}</ram:PostcodeCode>` : ''}`
    + `${p.adresse ? `<ram:LineOne>${esc(txt(p.adresse))}</ram:LineOne>` : ''}${p.ville ? `<ram:CityName>${esc(txt(p.ville))}</ram:CityName>` : ''}`
    + `<ram:CountryID>${esc(p.pays || 'FR')}</ram:CountryID></ram:PostalTradeAddress>`
  if (p.email) x += `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${esc(txt(p.email))}</ram:URIID></ram:URIUniversalCommunication>`
  if (p.tva) x += `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(p.tva.replace(/\s+/g, '').toUpperCase())}</ram:ID></ram:SpecifiedTaxRegistration>`
  else if (vendeur && franchise && p.siren) x += `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${esc(p.siren)}</ram:ID></ram:SpecifiedTaxRegistration>`
  return x
}

export function construireXml(e: Entree): string {
  const { doc, lignes, donnees: d } = e
  const v = d.vendeur, franchise = v.regime_tva === 'franchise'
  const avoir = doc.type === 'avoir'
  // Catégorie TVA de chaque ligne : S normal, Z taux zéro, AE autoliquidation, E exonéré (franchise en base)
  const cat = (taux: number) => (doc.autoliquidation ? 'AE' : franchise ? 'E' : taux === 0 ? 'Z' : 'S')
  const lg = lignes.map(l => ({ ...l, tva_taux: doc.autoliquidation || franchise ? 0 : l.tva_taux }))
  const t = calcul(lg)
  const groupes = new Map<string, { cat: string; taux: number; base: number; tva: number }>()
  for (const l of lg) {
    const c = cat(l.tva_taux), k = `${c}|${l.tva_taux}`
    const g = groupes.get(k) ?? { cat: c, taux: l.tva_taux, base: 0, tva: 0 }
    g.base += Math.round(l.quantite * l.prix_unitaire_cents); groupes.set(k, g)
  }
  for (const g of groupes.values()) g.tva = Math.round(g.base * g.taux / 100)

  const services = doc.categorie_operation !== 'LB'
  const notes: [string | null, string][] = [
    ['PMD', 'En cas de retard de paiement : pénalités égales à 3 fois le taux d\'intérêt légal.'],
    ['PMT', 'Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 EUR.'],
    ['AAB', 'Pas d\'escompte pour paiement anticipé.'],
    ['BAR', BAR(d.client)],
  ]
  if (doc.autoliquidation) notes.push([null, 'Autoliquidation : TVA due par le preneur assujetti (article 283, 2 nonies du CGI).'])
  if (franchise) notes.push([null, 'TVA non applicable, article 293 B du CGI.'])
  if (doc.mention_tva_reduite) notes.push([null, txt(doc.mention_tva_reduite)])
  if (doc.retenue_garantie_pct > 0) notes.push([null, `Retenue de garantie de ${doc.retenue_garantie_pct} % du montant TTC.`])
  if (doc.nature === 'acompte') notes.push([null, 'Facture d\'acompte.'])

  let x = `<?xml version="1.0" encoding="UTF-8"?>\n<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
  x += `<rsm:ExchangedDocumentContext><ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>${CADRE[doc.categorie_operation]}</ram:ID></ram:BusinessProcessSpecifiedDocumentContextParameter>`
    + `<ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${PROFIL_EN16931}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>`
  x += `<rsm:ExchangedDocument><ram:ID>${esc(doc.numero ?? '')}</ram:ID><ram:TypeCode>${doc.nature === 'acompte' && !avoir ? '386' : TYPE_CODE[doc.type]}</ram:TypeCode>`
    + `<ram:IssueDateTime><udt:DateTimeString format="102">${date102(doc.date_emission)}</udt:DateTimeString></ram:IssueDateTime>`
  for (const [code, contenu] of notes) x += `<ram:IncludedNote><ram:Content>${esc(contenu)}</ram:Content>${code ? `<ram:SubjectCode>${code}</ram:SubjectCode>` : ''}</ram:IncludedNote>`
  x += `</rsm:ExchangedDocument><rsm:SupplyChainTradeTransaction>`

  lg.forEach((l, i) => {
    x += `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>`
      + `<ram:SpecifiedTradeProduct><ram:Name>${esc(txt(l.designation))}</ram:Name></ram:SpecifiedTradeProduct>`
      + `<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${eur(l.prix_unitaire_cents)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>`
      + `<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${codeUnite(l.unite)}">${nb(l.quantite)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>`
      + `<ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${cat(l.tva_taux)}</ram:CategoryCode><ram:RateApplicablePercent>${l.tva_taux.toFixed(2)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`
      + `<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${eur(Math.round(l.quantite * l.prix_unitaire_cents))}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`
  })

  x += `<ram:ApplicableHeaderTradeAgreement><ram:SellerTradeParty>${partie(v, true, franchise)}</ram:SellerTradeParty>`
    + `<ram:BuyerTradeParty>${partie(d.client, false)}</ram:BuyerTradeParty></ram:ApplicableHeaderTradeAgreement>`

  x += `<ram:ApplicableHeaderTradeDelivery>`
  if (d.livraison) x += `<ram:ShipToTradeParty><ram:PostalTradeAddress>${d.livraison.code_postal ? `<ram:PostcodeCode>${esc(txt(d.livraison.code_postal))}</ram:PostcodeCode>` : ''}`
    + `${d.livraison.adresse ? `<ram:LineOne>${esc(txt(d.livraison.adresse))}</ram:LineOne>` : ''}${d.livraison.ville ? `<ram:CityName>${esc(txt(d.livraison.ville))}</ram:CityName>` : ''}`
    + `<ram:CountryID>${esc(d.livraison.pays || 'FR')}</ram:CountryID></ram:PostalTradeAddress></ram:ShipToTradeParty>`
  if (doc.date_prestation) x += `<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime><udt:DateTimeString format="102">${date102(doc.date_prestation)}</udt:DateTimeString></ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>`
  x += `</ram:ApplicableHeaderTradeDelivery>`

  x += `<ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>`
  if (v.iban && !avoir) x += `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>30</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${esc(iban(v.iban))}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>`
    + `${v.bic ? `<ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>${esc(iban(v.bic))}</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>` : ''}</ram:SpecifiedTradeSettlementPaymentMeans>`
  for (const g of groupes.values()) {
    x += `<ram:ApplicableTradeTax><ram:CalculatedAmount>${eur(g.tva)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>`
    if (g.cat === 'AE') x += `<ram:ExemptionReason>Autoliquidation</ram:ExemptionReason>`
    if (g.cat === 'E') x += `<ram:ExemptionReason>TVA non applicable, article 293 B du CGI</ram:ExemptionReason>`
    x += `<ram:BasisAmount>${eur(g.base)}</ram:BasisAmount><ram:CategoryCode>${g.cat}</ram:CategoryCode>`
    if (g.cat === 'E') x += `<ram:ExemptionReasonCode>VATEX-FR-FRANCHISE</ram:ExemptionReasonCode>`
    if (v.option_debits && services && g.cat !== 'E') x += `<ram:DueDateTypeCode>5</ram:DueDateTypeCode>`   // BT-8 : option pour la TVA sur les débits
    x += `<ram:RateApplicablePercent>${g.taux.toFixed(2)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`
  }
  if (!avoir) {
    const cond = [txt(v.conditions_paiement) || 'Paiement à 30 jours à compter de la date de la facture.',
      doc.retenue_garantie_pct > 0 ? `Retenue de garantie ${doc.retenue_garantie_pct} % du montant TTC.` : ''].filter(Boolean).join(' ')
    x += `<ram:SpecifiedTradePaymentTerms><ram:Description>${esc(cond)}</ram:Description>`
    if (doc.date_echeance) x += `<ram:DueDateDateTime><udt:DateTimeString format="102">${date102(doc.date_echeance)}</udt:DateTimeString></ram:DueDateDateTime>`
    x += `</ram:SpecifiedTradePaymentTerms>`
  }
  x += `<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${eur(t.ht)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${eur(t.ht)}</ram:TaxBasisTotalAmount>`
    + `<ram:TaxTotalAmount currencyID="EUR">${eur(t.tva)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${eur(t.ttc)}</ram:GrandTotalAmount><ram:DuePayableAmount>${eur(t.ttc)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>`
  if (avoir && e.origine) x += `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${esc(e.origine.numero)}</ram:IssuerAssignedID><ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${date102(e.origine.date)}</qdt:DateTimeString></ram:FormattedIssueDateTime></ram:InvoiceReferencedDocument>`
  x += `</ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>\n`
  return x
}

/** Données figées de l'émission ; pour les documents émis avant la migration 0004, on reconstitue depuis les données actuelles. */
export function donneesDepuis(doc: Pick<Document, 'donnees_facture'>, repli: DonneesFacture): DonneesFacture { return doc.donnees_facture ?? repli }
export type { Legal }
