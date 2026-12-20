// PDF Factur-X : un PDF/A-3b lisible par un humain, avec le XML (profil EN 16931) incorporé sous le nom « factur-x.xml ».
// Chargé à la demande (import dynamique) pour ne pas alourdir l'application.
import { calcul, NATURES, signe } from './documents'
import { construireXml, PROFIL_EN16931, type Entree } from './facturx'

export type ChargeurAsset = (nom: string) => Promise<Uint8Array>
const chargerParDefaut: ChargeurAsset = async nom => {
  const r = await fetch(`/assets/${nom}`); if (!r.ok) throw new Error(`Fichier ${nom} introuvable`)
  return new Uint8Array(await r.arrayBuffer())
}

const NS_FX = 'urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#'
const propriete = (nom: string, desc: string) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${nom}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${desc}</pdfaProperty:description></rdf:li>`
const xe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const iso = (d: Date) => d.toISOString().replace(/\.\d+Z$/, 'Z')

export function construireXmp(titre: string, auteur: string, date: Date): string {
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xe(titre)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xe(auteur)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>Artiko</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>Artiko</xmp:CreatorTool><xmp:CreateDate>${iso(date)}</xmp:CreateDate><xmp:ModifyDate>${iso(date)}</xmp:ModifyDate></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="${NS_FX}"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>${NS_FX}</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${propriete('DocumentFileName', 'name of the embedded XML invoice file')}${propriete('DocumentType', 'INVOICE')}${propriete('Version', 'The actual version of the Factur-X XML schema')}${propriete('ConformanceLevel', 'The conformance level of the embedded Factur-X data')}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
</rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`
}

const montant = (c: number) => (c / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, ' ') + ' €'
const dateFr = (s: string) => { const [a, m, j] = s.slice(0, 10).split('-'); return `${j}/${m}/${a}` }
const propre = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ').replace(/[\u0000-\u0008\u000b-\u001f]/g, '')

export async function construirePdfFacturX(e: Entree, chargeur: ChargeurAsset = chargerParDefaut): Promise<{ pdf: Uint8Array; xml: string }> {
  const { PDFDocument, PDFName, PDFString, PDFHexString, rgb } = await import('pdf-lib')
  const fontkit = (await import('@pdf-lib/fontkit')).default
  const xml = construireXml(e)
  const xmlBytes = new TextEncoder().encode(xml)
  const { doc, lignes, donnees: d } = e
  const v = d.vendeur, c = d.client
  const titre = `${doc.type === 'avoir' ? 'Avoir' : 'Facture'} ${doc.numero ?? ''} - ${v.nom}`
  const maintenant = new Date(Math.floor(Date.now() / 1000) * 1000)

  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  pdf.setTitle(titre); pdf.setAuthor(v.nom); pdf.setCreator('Artiko'); pdf.setProducer('Artiko')
  pdf.setCreationDate(maintenant); pdf.setModificationDate(maintenant)
  const fn = await pdf.embedFont(await chargeur('DejaVuSans.ttf'), { subset: true })
  const fb = await pdf.embedFont(await chargeur('DejaVuSans-Bold.ttf'), { subset: true })

  // ───── mise en page ─────
  const L = 40, R = 555, H = 842, BAS = 60
  let page = pdf.addPage([595, H]); let y = H - 45
  const noir = rgb(0.1, 0.1, 0.1), gris = rgb(0.4, 0.4, 0.4)
  const largeur = (t: string, taille: number, gras = false) => (gras ? fb : fn).widthOfTextAtSize(t, taille)
  const decouper = (t: string, max: number, taille: number, gras = false) => {
    const mots = propre(t).split(/\s+/).filter(Boolean); const out: string[] = []; let cur = ''
    for (const m of mots) { const essai = cur ? `${cur} ${m}` : m; if (largeur(essai, taille, gras) <= max || !cur) cur = essai; else { out.push(cur); cur = m } }
    if (cur) out.push(cur); return out
  }
  const nouvellePage = () => { page = pdf.addPage([595, H]); y = H - 45 }
  const texte = (t: string, x: number, yy: number, o: { taille?: number; gras?: boolean; droite?: boolean; couleur?: ReturnType<typeof rgb> } = {}) => {
    const taille = o.taille ?? 9, s = propre(t); const w = largeur(s, taille, o.gras)
    page.drawText(s, { x: o.droite ? x - w : x, y: yy, size: taille, font: o.gras ? fb : fn, color: o.couleur ?? noir })
  }
  const bloc = (lignesTxt: string[], x: number, yy: number, o: { taille?: number; gras?: boolean; pas?: number; max?: number } = {}) => {
    const pas = o.pas ?? 12; let k = 0
    for (const t of lignesTxt.filter(Boolean)) for (const l of decouper(t, o.max ?? 240, o.taille ?? 9, o.gras)) { texte(l, x, yy - k * pas, o); k++ }
    return k * pas
  }

  const s = signe(doc.type), t = calcul(lignes)
  const entetes = [v.nom, v.adresse ?? '', [v.code_postal, v.ville].filter(Boolean).join(' '), v.telephone ?? '', v.email ?? '',
    [v.forme_juridique, v.capital_cents != null ? `au capital de ${montant(v.capital_cents)}` : ''].filter(Boolean).join(' '),
    v.siret ? `SIRET ${v.siret}` : '', v.rcs ?? '', v.regime_tva !== 'franchise' && v.tva ? `TVA intracommunautaire ${v.tva}` : '']
  texte(propre(v.nom), L, y, { taille: 13, gras: true })
  const hv = bloc(entetes.slice(1), L, y - 15)
  texte(`${doc.type === 'avoir' ? 'AVOIR' : 'FACTURE'} ${doc.numero ?? ''}`, R, y, { taille: 13, gras: true, droite: true })
  let yr = y - 16
  const droite = (l: string, g = false) => { texte(l, R, yr, { droite: true, gras: g }); yr -= 12 }
  droite(`Date : ${dateFr(doc.date_emission)}`)
  if (doc.date_prestation) droite(`Date de prestation : ${dateFr(doc.date_prestation)}`)
  if (doc.date_echeance && doc.type !== 'avoir') droite(`Échéance : ${dateFr(doc.date_echeance)}`)
  if (doc.type === 'facture' && doc.nature !== 'standard') droite(NATURES[doc.nature] ?? '', true)
  if (e.origine) droite(`Avoir sur facture ${e.origine.numero} du ${dateFr(e.origine.date)}`)
  yr -= 8
  texte(c.nom, 330, yr, { gras: true, taille: 10 }); yr -= 13
  const hc = bloc([c.adresse ?? '', [c.code_postal, c.ville].filter(Boolean).join(' '), c.siren ? `SIREN ${c.siren}` : '', c.tva ? `TVA ${c.tva}` : ''], 330, yr, { max: 220 })
  y = Math.min(y - 15 - hv, yr - hc) - 14
  if (d.livraison) { y -= bloc([`Adresse de livraison / du chantier : ${[d.livraison.adresse, d.livraison.code_postal, d.livraison.ville].filter(Boolean).join(', ')}`], L, y, { max: 500 }) + 6 }
  const objet = (e.doc as { objet?: string | null }).objet
  if (objet) { y -= bloc([`Objet : ${objet}`], L, y, { max: 500 }) + 6 }

  // ───── tableau ─────
  const colonnes = { des: L + 4, qte: 330, uni: 345, pu: 440, tva: 478, tot: R - 4 }
  const enTete = () => {
    page.drawRectangle({ x: L, y: y - 4, width: R - L, height: 16, color: rgb(0.9, 0.92, 0.96) })
    texte('Désignation', colonnes.des, y, { gras: true, taille: 8.5 }); texte('Qté', colonnes.qte, y, { gras: true, taille: 8.5, droite: true })
    texte('Unité', colonnes.uni, y, { gras: true, taille: 8.5 }); texte('PU HT', colonnes.pu, y, { gras: true, taille: 8.5, droite: true })
    texte('TVA', colonnes.tva + 22, y, { gras: true, taille: 8.5, droite: true }); texte('Total HT', colonnes.tot, y, { gras: true, taille: 8.5, droite: true })
    y -= 18
  }
  enTete()
  for (const l of lignes) {
    const lg = decouper(l.designation, 235, 9)
    if (y - lg.length * 12 < BAS + 40) { nouvellePage(); enTete() }
    lg.forEach((m, k) => texte(m, colonnes.des, y - k * 12))
    texte(String(+l.quantite.toFixed(4)).replace('.', ','), colonnes.qte, y, { droite: true }); texte(l.unite, colonnes.uni, y)
    texte(montant(l.prix_unitaire_cents), colonnes.pu, y, { droite: true }); texte(`${String(l.tva_taux).replace('.', ',')} %`, colonnes.tva + 22, y, { droite: true })
    texte(montant(Math.round(l.quantite * l.prix_unitaire_cents) * s), colonnes.tot, y, { droite: true })
    y -= lg.length * 12 + 3
    page.drawLine({ start: { x: L, y: y + 8 }, end: { x: R, y: y + 8 }, thickness: 0.3, color: rgb(0.8, 0.8, 0.8) })
  }

  // ───── totaux ─────
  if (y < BAS + 120) nouvellePage()
  y -= 8
  const ligneTot = (a: string, b: string, g = false) => { texte(a, 420, y, { gras: g, droite: true }); texte(b, R - 4, y, { gras: g, droite: true }); y -= 13 }
  ligneTot('Total HT', montant(t.ht * s))
  for (const [k, x] of Object.entries(t.parTaux)) ligneTot(`TVA ${k.replace('.', ',')} % sur ${montant(x.base * s)}`, montant(x.tva * s))
  ligneTot('Total TTC', montant(t.ttc * s), true)
  const retenue = Math.round(t.ttc * doc.retenue_garantie_pct / 100)
  if (retenue > 0) { ligneTot(`Retenue de garantie ${doc.retenue_garantie_pct} %`, `- ${montant(retenue * s)}`); ligneTot('Net à payer', montant((t.ttc - retenue) * s), true) }

  // ───── mentions ─────
  y -= 10
  const mentions: string[] = []
  if (doc.autoliquidation) mentions.push('Autoliquidation : TVA due par le preneur assujetti (article 283, 2 nonies du CGI).')
  if (v.regime_tva === 'franchise') mentions.push('TVA non applicable, article 293 B du CGI.')
  if (doc.mention_tva_reduite) mentions.push(doc.mention_tva_reduite)
  if (doc.type === 'facture') { mentions.push(v.conditions_paiement ?? ''); mentions.push(v.mentions_recouvrement ?? '')
    if (v.iban) mentions.push(`Règlement par virement : IBAN ${v.iban}${v.bic ? ` · BIC ${v.bic}` : ''}`) }
  if (doc.type === 'avoir') mentions.push('Avoir à valoir sur la facture d\'origine.')
  if (v.option_debits && doc.categorie_operation !== 'LB') mentions.push('Option pour le paiement de la taxe d\'après les débits.')
  mentions.push(`Catégorie d'opération : ${({ PS: 'prestations de services', LB: 'livraisons de biens', LBPS: 'livraisons de biens et prestations de services' })[doc.categorie_operation]}.`)
  for (const m of mentions.filter(Boolean)) {
    const n = decouper(m, R - L, 8).length
    if (y - n * 11 < BAS) nouvellePage()
    y -= bloc([m], L, y, { taille: 8, pas: 11, max: R - L }) + 3
  }
  for (const p of pdf.getPages()) p.drawText(propre('Facture électronique Factur-X (profil EN 16931) : le fichier factur-x.xml est incorporé dans ce PDF.'), { x: L, y: 30, size: 7, font: fn, color: gris })

  // ───── PDF/A-3 + Factur-X ─────
  const ctx = pdf.context
  const xmp = ctx.stream(new TextEncoder().encode(construireXmp(titre, v.nom, maintenant)), { Type: 'Metadata', Subtype: 'XML' })
  pdf.catalog.set(PDFName.of('Metadata'), ctx.register(xmp))
  const icc = ctx.register(ctx.stream(await chargeur('sRGB.icc'), { N: 3 }))
  pdf.catalog.set(PDFName.of('OutputIntents'), ctx.obj([ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1',
    OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'), Info: PDFString.of('sRGB IEC61966-2.1'), DestOutputProfile: icc })]))
  const flux = ctx.register(ctx.flateStream(xmlBytes, { Type: 'EmbeddedFile', Subtype: PDFName.of('text/xml'), Params: { Size: xmlBytes.length, ModDate: PDFString.fromDate(maintenant) } }))
  const spec = ctx.register(ctx.obj({ Type: 'Filespec', F: PDFString.of('factur-x.xml'), UF: PDFHexString.fromText('factur-x.xml'),
    Desc: PDFString.of('Factur-X invoice'), AFRelationship: 'Alternative', EF: { F: flux, UF: flux } }))
  pdf.catalog.set(PDFName.of('AF'), ctx.obj([spec]))
  pdf.catalog.set(PDFName.of('Names'), ctx.obj({ EmbeddedFiles: { Names: [PDFHexString.fromText('factur-x.xml'), spec] } }))
  pdf.catalog.set(PDFName.of('Lang'), PDFString.of('fr-FR'))
  const idHex = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('')
  ctx.trailerInfo.ID = ctx.obj([PDFHexString.of(idHex), PDFHexString.of(idHex)])

  return { pdf: await pdf.save({ useObjectStreams: false }), xml }
}
export { PROFIL_EN16931 }
