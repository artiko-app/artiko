// Mode démo : imite l'API Supabase utilisée par l'appli, avec des données stockées dans le navigateur.
// Reproduit les règles d'accès (patron / salarié) et les règles métier de la migration SQL.
import { iso, lundi } from './format'

type Row = Record<string, any>
type Err = { message: string } | null
const CLE = 'artiko-demo-v13'
const TABLES = ['equipes', 'plans', 'entreprises', 'abonnements', 'membres', 'invitations', 'clients', 'chantiers', 'chantier_membres',
  'planning', 'chantier_documents', 'documents', 'document_lignes', 'entreprise_legal', 'heures_jours', 'soldes_mensuels',
  'materiel_signalements', 'notifications', 'chantier_photos', 'absences', 'chantier_avancement', 'articles', 'chantier_materiel', 'chantier_taches']
const fichiersDemo = new Map<string, string>()
const uid = () => (crypto as any).randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()
const now = () => new Date().toISOString()

const PLANS: Row[] = [
  ['palier_1', '1 à 5 salariés', 1, 5, 1900, 19000], ['palier_2', '6 à 20 salariés', 6, 20, 3900, 39000],
  ['palier_3', '21 à 50 salariés', 21, 50, 6900, 69000], ['palier_4', '51 à 100 salariés', 51, 100, 10900, 109000],
  ['palier_5', '101 à 250 salariés', 101, 250, 19900, 199000], ['palier_6', '251 à 500 salariés', 251, 500, 34900, 349000],
].map(([code, nom, min, max, m, a], i) => ({ code, nom, min_salaries: min, max_salaries: max, prix_mensuel_cents: m, prix_annuel_cents: a, ordre: i + 1, actif: true }))

interface Etat { users: { id: string; email: string; password: string }[]; session: string | null; t: Record<string, Row[]> }
let etat: Etat
const ecouteurs: ((e: string, s: any) => void)[] = []

function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)) } catch { /* stockage indisponible : mémoire seule */ } }
function charger() {
  try { const s = localStorage.getItem(CLE); if (s) { etat = JSON.parse(s); return } } catch { /* ignore */ }
  etat = seed(); sauver()
}
export function reinitialiserDemo() { try { localStorage.removeItem(CLE) } catch { /* ignore */ } location.reload() }

function seed(): Etat {
  const t: Record<string, Row[]> = {}; TABLES.forEach(n => t[n] = []); t.plans = PLANS.map(p => ({ ...p }))
  const E = 'ent-demo', P = 'mem-patron', K = 'mem-karim', L = 'mem-lucas', T = 'mem-thomas'
  t.entreprises.push({ id: E, nom: 'Dupont Rénovation', created_at: now() })
  t.abonnements.push({ entreprise_id: E, plan_code: 'palier_1', periodicite: 'mensuel', statut: 'essai', essai_fin: new Date(Date.now() + 11 * 864e5).toISOString() })
  const m = (id: string, user_id: string | null, role: string, prenom: string, nom: string, poste: string | null) =>
    t.membres.push({ id, entreprise_id: E, user_id, role, prenom, nom, poste, email: user_id ? (role === 'patron' ? 'patron@demo.artiko.fr' : 'salarie@demo.artiko.fr') : null, actif: true, created_at: now() })
  m(P, 'u-patron', 'patron', 'Jean', 'Dupont', null); m(K, 'u-sal', 'salarie', 'Julien', 'Perrin', 'Carreleur')
  m(L, null, 'salarie', 'Lucas', 'Martin', 'Plaquiste'); m(T, null, 'salarie', 'Thomas', 'Leroy', 'Maçon')
  Object.assign(t.membres.find(x => x.id === K)!, { fonction: 'chef', chef_id: null }); Object.assign(t.membres.find(x => x.id === L)!, { fonction: 'ouvrier', chef_id: K }); Object.assign(t.membres.find(x => x.id === T)!, { fonction: 'ouvrier', chef_id: 'mem-mathieu' })
  m('mem-mathieu', null, 'salarie', 'Mathieu', 'Girard', 'Chef de chantier'); Object.assign(t.membres.find(x => x.id === 'mem-mathieu')!, { fonction: 'chef', chef_id: null })
  m('mem-leo', null, 'salarie', 'Léo', 'Bernard', 'Aide maçon'); Object.assign(t.membres.find(x => x.id === 'mem-leo')!, { fonction: 'interimaire', chef_id: 'mem-mathieu' })
  t.equipes.push({ id: 'eq1', entreprise_id: E, nom: 'Équipe 1', created_at: now() }, { id: 'eq2', entreprise_id: E, nom: 'Équipe 2', created_at: now() })
  ;[[K, 'eq1'], [L, 'eq1'], ['mem-mathieu', 'eq2'], [T, 'eq2'], ['mem-leo', 'eq2']].forEach(([id, eq]) => Object.assign(t.membres.find(x => x.id === id)!, { equipe_id: eq }))
  const c = (id: string, nom: string, type: string, ville: string, email: string, tel: string, plus: Row = {}) =>
    t.clients.push({ id, entreprise_id: E, nom, type, ville, email, telephone: tel, pays: 'FR', created_at: now(), ...plus })
  c('cl1', 'Mme Lefèvre', 'particulier', 'Ancenis', 'lefevre@exemple.fr', '06 12 34 56 78', { adresse: '3 rue des Roses', code_postal: '44150' })
  c('cl2', 'SCI Les Tilleuls', 'professionnel', 'Nantes', 'contact@tilleuls.fr', '02 40 00 11 22', { adresse: '5 avenue Foch', code_postal: '44000', siren: '987654321', siret: '98765432100019', tva_numero: 'FR55987654321' })
  c('cl3', 'M. Garnier', 'particulier', 'Riaillé', 'garnier@exemple.fr', '06 98 76 54 32')
  const ch = (id: string, nom: string, client_id: string, ville: string, statut: string, debut: string) =>
    t.chantiers.push({ id, entreprise_id: E, nom, client_id, ville, statut, date_debut: debut, date_fin: null, adresse: '12 rue des Artisans', description: 'Chantier d\'exemple pour la démonstration.', created_at: now() })
  const lu = lundi()
  ch('ch1', 'Rénovation salle de bain', 'cl1', 'Ancenis', 'en_cours', iso(lu))
  ch('ch2', 'Extension maison', 'cl3', 'Riaillé', 'a_planifier', iso(new Date(lu.getTime() + 21 * 864e5)))
  ch('ch3', 'Ravalement de façade', 'cl2', 'Nantes', 'en_cours', iso(new Date(lu.getTime() - 14 * 864e5)))
  ;[['ch1', K], ['ch1', L], ['ch3', K], ['ch3', T], ['ch3', 'mem-mathieu'], ['ch3', 'mem-leo']].forEach(([chantier_id, membre_id]) => t.chantier_membres.push({ chantier_id, membre_id }))
  const av = (id: string, chantier_id: string, membre_id: string, pourcentage: number, commentaire: string, jours: number) =>
    t.chantier_avancement.push({ id, entreprise_id: E, chantier_id, membre_id, pourcentage, commentaire, created_at: new Date(Date.now() - jours * 864e5).toISOString() })
  av('av1', 'ch1', K, 30, 'Démolition faite, plomberie en cours', 4); av('av2', 'ch1', K, 60, 'Cloisons posées, carrelage demain', 1)
  av('av3', 'ch3', 'mem-mathieu', 40, 'Façade nord enduite, échafaudage à déplacer', 2)
  const mt = (chantier_id: string, categorie: string, designation: string, quantite: number, unite: string, details: Row) =>
    t.chantier_materiel.push({ id: uid(), entreprise_id: E, chantier_id, categorie, designation, quantite, unite, details, note: null, created_at: now() })
  const jr = (n: number) => iso(new Date(lu.getTime() + n * 86400000))
  const tc = (chantier_id: string, jour: string, titre: string) => t.chantier_taches.push({ id: uid(), entreprise_id: E, chantier_id, jour, titre, note: null, created_at: now() })
  mt('ch3', 'Échafaudage', 'Échafaudage de pied', 1, 'ensemble', { longueur: 40, hauteur: 8, plateaux: 24, pieds: 30, jours: 10 })
  mt('ch3', 'Maçonnerie', 'Benne à gravats', 1, 'pièce', { volume: '8 m³' })
  mt('ch3', 'Maçonnerie', 'Bétonnière', 1, 'pièce', { taille: '160 L' })
  Object.assign(t.chantier_materiel[0], { date_debut: jr(0), date_fin: jr(4) }); Object.assign(t.chantier_materiel[2], { date_debut: jr(0), date_fin: jr(0) })
  tc('ch3', jr(0), 'Coulage béton'); tc('ch3', jr(2), 'Enduit façade nord'); tc('ch3', jr(3), 'Enduit façade nord')
  mt('ch1', 'Placo / plâtrerie', 'Plaques de plâtre', 20, 'plaques', { type: 'BA13 hydro' })
  for (let i = 0; i < 8; i++) { const d = new Date(); d.setDate(d.getDate() + i); if (i > 0 && d.getDay() % 6 === 0) continue
    t.planning.push({ id: uid(), entreprise_id: E, chantier_id: i % 3 === 2 ? 'ch3' : 'ch1', membre_id: K, jour: iso(d), note: null }) }
  t.documents.push({ id: 'd1', entreprise_id: E, type: 'devis', numero: 'DEV-2026-0001', emis_le: now(), nature: 'standard', retenue_garantie_pct: 0, autoliquidation: false, client_id: 'cl1', chantier_id: 'ch1', statut: 'accepte', date_emission: iso(new Date(lu.getTime() - 20 * 864e5)), objet: 'Salle de bain complète', created_at: now() })
  t.documents.push({ id: 'd2', entreprise_id: E, type: 'devis', numero: 'DEV-2026-0002', emis_le: now(), nature: 'standard', retenue_garantie_pct: 0, autoliquidation: false, client_id: 'cl3', chantier_id: 'ch2', statut: 'envoye', date_emission: iso(new Date(lu.getTime() - 3 * 864e5)), objet: 'Extension 20 m²', created_at: now() })
  t.documents.push({ id: 'd3', entreprise_id: E, type: 'facture', numero: 'FAC-2026-0001', emis_le: now(), nature: 'acompte', retenue_garantie_pct: 0, autoliquidation: false, client_id: 'cl2', chantier_id: 'ch3', statut: 'paye', date_emission: iso(new Date(lu.getTime() - 9 * 864e5)), objet: 'Acompte ravalement', created_at: now() })
  const jours = [['08:00', '17:00', true], ['07:30', '16:30', true], ['08:00', '17:30', false], ['08:00', '16:00', true]]
  jours.forEach(([a, b, repas], i) => { const d = new Date(lu.getTime() + i * 864e5); const pause = 60
    const [h1, m1] = (a as string).split(':').map(Number), [h2, m2] = (b as string).split(':').map(Number)
    if (d <= new Date()) t.heures_jours.push({ id: uid(), entreprise_id: E, membre_id: K, jour: iso(d), chantier_id: 'ch1', statut_jour: 'present', debut: a, fin: b, pause_minutes: pause, minutes_travaillees: h2 * 60 + m2 - h1 * 60 - m1 - pause, repas, validation: 'dec', created_at: now() }) })
  t.materiel_signalements.push({ id: uid(), entreprise_id: E, membre_id: K, chantier_id: 'ch1', description: 'Colle carrelage, 3 sacs de 25 kg', urgent: true, traite: false, created_at: now() })
  t.notifications.push({ id: uid(), entreprise_id: E, titre: 'Matériel manquant (urgent)', corps: 'Colle carrelage, 3 sacs de 25 kg', lue: false, created_at: now() })
  return { users: [{ id: 'u-patron', email: 'patron@demo.artiko.fr', password: 'demo' }, { id: 'u-sal', email: 'salarie@demo.artiko.fr', password: 'demo' }], session: null, t }
}

// ───────── droits d'accès (équivalent des policies RLS) ─────────
const mesMembres = () => etat.t.membres.filter(m => m.user_id === etat.session && m.actif)
const mesEnt = () => mesMembres().map(m => m.entreprise_id)
const patron = (ent: string) => mesMembres().some(m => m.entreprise_id === ent && m.role === 'patron')
const monMembre = (ent: string) => mesMembres().find(m => m.entreprise_id === ent)?.id
const chantiersAffectes = (ent: string) => etat.t.chantier_membres.filter(x => x.membre_id === monMembre(ent)).map(x => x.chantier_id)

function visible(table: string, r: Row): boolean {
  if (table === 'plans') return true
  const ent = r.entreprise_id ?? etat.t.documents.find(d => d.id === r.document_id)?.entreprise_id ?? etat.t.chantiers.find(c => c.id === r.chantier_id)?.entreprise_id
  if (table === 'entreprises') return mesEnt().includes(r.id)
  if (!mesEnt().includes(ent)) return false
  if (patron(ent)) return true
  switch (table) {
    case 'membres': case 'equipes': return true
    case 'chantiers': return chantiersAffectes(ent).includes(r.id)
    case 'chantier_membres': return r.membre_id === monMembre(ent)
    case 'chantier_documents': case 'chantier_photos': case 'chantier_avancement': case 'chantier_materiel': case 'chantier_taches': return chantiersAffectes(ent).includes(r.chantier_id)
    case 'absences': return r.membre_id === monMembre(ent)
    case 'planning': case 'heures_jours': case 'soldes_mensuels': case 'materiel_signalements': return r.membre_id === monMembre(ent)
    default: return false
  }
}
function ecritureOk(table: string, r: Row): boolean {
  if (table === 'plans' || table === 'abonnements') return false
  const ent = (table === 'entreprises' ? r.id : r.entreprise_id) ?? etat.t.documents.find(d => d.id === r.document_id)?.entreprise_id ?? etat.t.chantiers.find(c => c.id === r.chantier_id)?.entreprise_id
  if (!mesEnt().includes(ent)) return false
  if (patron(ent)) return true
  if (table === 'heures_jours' || table === 'materiel_signalements') return r.membre_id === monMembre(ent)
  if (table === 'chantier_photos' || table === 'chantier_avancement') return r.membre_id === monMembre(ent) && chantiersAffectes(ent).includes(r.chantier_id)
  if (table === 'absences') return r.membre_id === monMembre(ent) && (r.statut ?? 'demande') === 'demande'
  if (table === 'notifications') return true
  return false
}

// ───────── règles métier (équivalent des triggers) ─────────
function palier(ent: string) {
  const nb = etat.t.membres.filter(m => m.entreprise_id === ent && m.role === 'salarie' && m.actif).length
  const p = [...etat.t.plans].sort((a, b) => a.max_salaries - b.max_salaries).find(p => p.max_salaries >= Math.max(nb, 1))
  const a = etat.t.abonnements.find(a => a.entreprise_id === ent); if (a && p) a.plan_code = p.code
}
function verifierSalarie(m: Row, id?: string): string | null {
  if (m.role !== 'salarie' || !m.actif) return null
  const a = etat.t.abonnements.find(a => a.entreprise_id === m.entreprise_id)
  if (a && (['annule', 'impaye'].includes(a.statut) || (a.statut === 'essai' && new Date(a.essai_fin) < new Date()))) return 'Abonnement inactif : réactivez-le pour ajouter des salariés.'
  const nb = etat.t.membres.filter(x => x.entreprise_id === m.entreprise_id && x.role === 'salarie' && x.actif && x.id !== id).length
  return nb >= 500 ? 'Maximum de 500 salariés atteint. Contactez-nous pour une offre sur mesure.' : null
}
const DEFAUTS: Record<string, () => Row> = {
  equipes: () => ({ created_at: now() }), clients: () => ({ type: 'particulier', pays: 'FR', created_at: now() }), chantiers: () => ({ statut: 'a_planifier', created_at: now() }),
  absences: () => ({ statut: 'demande', type: 'absence', moment: 'jour' }),
  documents: () => ({ categorie_operation: 'PS', donnees_facture: null, date_echeance: null, nature: 'standard', retenue_garantie_pct: 0, autoliquidation: false, numero: null, emis_le: null, statut: 'brouillon', date_emission: iso(new Date()), created_at: now() }),
  heures_jours: () => ({ statut_jour: 'present', validation: 'dec', pause_minutes: 0, minutes_travaillees: 0, repas: false, created_at: now() }),
  materiel_signalements: () => ({ urgent: false, traite: false, medias: [], created_at: now() }), notifications: () => ({ lue: false, created_at: now() }),
  membres: () => ({ actif: true, created_at: now() }), document_lignes: () => ({ quantite: 1, unite: 'u', prix_unitaire_cents: 0, tva_taux: 10 }),
}
const RELATIONS: Record<string, string> = { clients: 'client_id', membres: 'membre_id' }

function jointures(rows: Row[], cols: string): Row[] {
  const rel = [...cols.matchAll(/(\w+)\(([^)]*)\)/g)].map(m => m[1])
  if (!rel.length) return rows
  return rows.map(r => { const o = { ...r }; rel.forEach(n => { const fk = RELATIONS[n]; o[n] = fk && r[fk] ? (etat.t[n].find(x => x.id === r[fk]) ?? null) : null }); return o })
}

class Requete implements PromiseLike<any> {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private cols = '*'; private opts: Row = {}; private payload: any; private filtres: ((r: Row) => boolean)[] = []
  private tri: [string, boolean] | null = null; private max: number | null = null; private mode: 'liste' | 'single' | 'maybe' = 'liste'
  private conflit: string[] = []
  constructor(private table: string) {}
  select(cols = '*', opts: Row = {}) { if (this.op === 'select') { this.cols = cols; this.opts = opts } else this.cols = cols; return this }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this }
  update(p: any) { this.op = 'update'; this.payload = p; return this }
  delete() { this.op = 'delete'; return this }
  upsert(p: any, o: Row = {}) { this.op = 'upsert'; this.payload = p; this.conflit = String(o.onConflict ?? 'id').split(','); return this }
  eq(c: string, v: any) { this.filtres.push(r => r[c] === v); return this }
  neq(c: string, v: any) { this.filtres.push(r => r[c] !== v); return this }
  gte(c: string, v: any) { this.filtres.push(r => r[c] >= v); return this }
  in(c: string, v: any[]) { this.filtres.push(r => v.includes(r[c])); return this }
  like(c: string, v: string) { const re = new RegExp('^' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 's'); this.filtres.push(r => re.test(String(r[c] ?? ''))); return this }
  lte(c: string, v: any) { this.filtres.push(r => r[c] <= v); return this }
  order(c: string, o: Row = {}) { this.tri = [c, o.ascending !== false]; return this }
  limit(n: number) { this.max = n; return this }
  single() { this.mode = 'single'; return this }
  maybeSingle() { this.mode = 'maybe'; return this }
  then<A, B>(ok?: ((v: any) => A | PromiseLike<A>) | null, ko?: ((e: any) => B | PromiseLike<B>) | null) { return Promise.resolve(this.exec()).then(ok, ko) }

  private fin(rows: Row[], error: Err = null, count?: number) {
    if (error) return { data: null, error, count: null }
    if (this.mode === 'single') return rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: { message: 'Aucun résultat' } }
    if (this.mode === 'maybe') return { data: rows[0] ?? null, error: null }
    return { data: rows, error: null, count: count ?? null }
  }
  private exec() {
    const tab = etat.t[this.table]; if (!tab) return this.fin([], { message: 'Table inconnue' })
    const sel = () => { let r = tab.filter(x => visible(this.table, x) && this.filtres.every(f => f(x)))
      if (this.tri) { const [c, asc] = this.tri; r = [...r].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)) }
      return this.max ? r.slice(0, this.max) : r }
    if (this.op === 'select') { const r = sel(); return this.opts.head ? { data: null, error: null, count: r.length } : this.fin(jointures(r, this.cols), null, r.length) }
    if (this.op === 'insert' || this.op === 'upsert') {
      const sortie: Row[] = []
      for (const brut of Array.isArray(this.payload) ? this.payload : [this.payload]) {
        let ligne: Row = { ...(DEFAUTS[this.table]?.() ?? {}), id: uid(), created_at: new Date().toISOString(), ...brut }
        const ex = this.op === 'upsert' ? tab.find(x => this.conflit.every(c => x[c] === ligne[c])) : undefined
        if (!ecritureOk(this.table, ligne)) return this.fin([], { message: 'Accès refusé' })
        if (this.table === 'heures_jours' && !patron(ligne.entreprise_id)) ligne.validation = 'dec'
        if (this.table === 'membres') { const e = verifierSalarie(ligne); if (e) return this.fin([], { message: e }) }
        if (ex) { if (this.table === 'heures_jours' && !patron(ex.entreprise_id)) { if (ex.validation === 'fait') return this.fin([], { message: 'Journée déjà validée par le patron' }); ligne.validation = ex.validation }
          Object.assign(ex, { ...ligne, id: ex.id }); sortie.push(ex) } else { tab.push(ligne); sortie.push(ligne) }
        if (this.table === 'materiel_signalements') etat.t.notifications.push({ id: uid(), entreprise_id: ligne.entreprise_id, titre: ligne.urgent ? 'Matériel manquant (urgent)' : 'Matériel manquant', corps: ligne.description, lue: false, created_at: now() })
        if (this.table === 'chantier_avancement') { const m = etat.t.membres.find(x => x.id === ligne.membre_id); const c = etat.t.chantiers.find(x => x.id === ligne.chantier_id)
          etat.t.notifications.push({ id: uid(), entreprise_id: ligne.entreprise_id, titre: 'Avancement : ' + (c?.nom ?? ''), corps: `${m?.prenom ?? ''} ${m?.nom ?? ''} : ${ligne.pourcentage} %${ligne.commentaire ? ' — ' + ligne.commentaire : ''}`, lue: false, created_at: new Date().toISOString() }) }
        if (this.table === 'membres') palier(ligne.entreprise_id)
      }
      sauver(); return this.fin(sortie)
    }
    const cibles = sel()
    if (this.op === 'update') {
      for (const r of cibles) { if (!ecritureOk(this.table, r)) return this.fin([], { message: 'Accès refusé' })
        const patch = { ...this.payload }
        if (this.table === 'documents' && r.emis_le && Object.keys(patch).some(k => k !== 'statut')) return this.fin([], { message: 'Un document émis ne peut plus être modifié : créez un avoir.' })
        if (this.table === 'heures_jours' && !patron(r.entreprise_id)) { if (r.validation === 'fait') return this.fin([], { message: 'Journée déjà validée par le patron' }); delete patch.validation }
        if (this.table === 'membres') { const e = verifierSalarie({ ...r, ...patch }, r.id); if (e) return this.fin([], { message: e }) }
        Object.assign(r, patch); if (this.table === 'membres') palier(r.entreprise_id) }
      sauver(); return this.fin(cibles)
    }
    for (const r of cibles) { if (!ecritureOk(this.table, r)) return this.fin([], { message: 'Accès refusé' })
      if (this.table === 'documents' && r.emis_le) return this.fin([], { message: 'Un document émis ne peut pas être supprimé : créez un avoir.' })
      tab.splice(tab.indexOf(r), 1); if (this.table === 'membres') palier(r.entreprise_id) }
    sauver(); return this.fin(cibles)
  }
}

const jAvant = (n: number) => new Date(Date.now() - n * 864e5).toISOString()
const adminDemo: { ent: Row[]; journal: Row[] } = { journal: [], ent: [
  { id: 'a1', nom: 'Dupont Rénovation', ville: 'Ancenis', email: null, created_at: jAvant(3), plan_code: 'palier_1', plan_nom: '1 à 5 salariés', periodicite: 'mensuel', statut: 'essai', essai_fin: new Date(Date.now() + 11 * 864e5).toISOString(), patron_nom: 'Marc Dupont', patron_email: 'marc@dupont-renov.fr', nb_salaries: 3, nb_assistants: 1, nb_chantiers: 4, nb_documents: 6, derniere_connexion: jAvant(0) },
  { id: 'a2', nom: 'SARL Bati Loire', ville: 'Nantes', email: null, created_at: jAvant(40), plan_code: 'palier_2', plan_nom: '6 à 20 salariés', periodicite: 'annuel', statut: 'actif', essai_fin: jAvant(26), patron_nom: 'Julie Martin', patron_email: 'julie@batiloire.fr', nb_salaries: 9, nb_assistants: 2, nb_chantiers: 12, nb_documents: 48, derniere_connexion: jAvant(1) },
  { id: 'a3', nom: 'Échafaudages Dubois', ville: 'Angers', email: null, created_at: jAvant(25), plan_code: 'palier_1', plan_nom: '1 à 5 salariés', periodicite: 'mensuel', statut: 'essai', essai_fin: jAvant(11), patron_nom: 'Paul Dubois', patron_email: 'paul@dubois-echaf.fr', nb_salaries: 2, nb_assistants: 0, nb_chantiers: 1, nb_documents: 0, derniere_connexion: jAvant(19) },
] }
function rpc(nom: string, a: Row) {
  if (nom === 'verifier_invitation') return { data: { valide: true, prenom: 'Julien', entreprise: 'Dupont Rénovation' }, error: null }
  if (nom === 'devis_a_signer' || nom === 'signer_devis') {
    const d = etat.t.documents.find(x => x.signature_token && x.signature_token === a.p_token && x.type === 'devis')
    if (nom === 'devis_a_signer') {
      if (!d) return { data: null, error: null }
      const ent = etat.t.entreprises.find(x => x.id === d.entreprise_id) ?? {}, cl = etat.t.clients.find(x => x.id === d.client_id)
      const lignes = etat.t.document_lignes.filter(l => l.document_id === d.id)
      const ht = lignes.reduce((n, l) => n + Math.round(l.quantite * l.prix_unitaire_cents), 0), tva = lignes.reduce((n, l) => n + Math.round(l.quantite * l.prix_unitaire_cents * l.tva_taux / 100), 0)
      return { data: { numero: d.numero, objet: d.objet, date_emission: d.date_emission, validite_jours: d.validite_jours ?? 30, delai_execution: d.delai_execution ?? null, statut: d.statut, signe_nom: d.signe_nom ?? null, signe_le: d.signe_le ?? null,
        retenue_garantie_pct: d.retenue_garantie_pct ?? 0, autoliquidation: !!d.autoliquidation, mention_tva_reduite: d.mention_tva_reduite ?? null, expire: false,
        entreprise: { nom: ent.nom, siret: ent.siret ?? null, adresse: ent.adresse ?? null, code_postal: ent.code_postal ?? null, ville: ent.ville ?? null, telephone: ent.telephone ?? null, email: ent.email ?? null, assureur: null },
        client: cl?.nom ?? null, ht, tva, ttc: ht + tva, lignes }, error: null }
    }
    if (!a.p_accord) return { data: null, error: { message: 'Coche « Bon pour accord » pour signer.' } }
    if (String(a.p_nom ?? '').trim().length < 3) return { data: null, error: { message: 'Écris ton nom et ton prénom.' } }
    if (!d) return { data: null, error: { message: 'Lien invalide.' } }
    if (d.signe_le) return { data: null, error: { message: 'Ce devis est déjà signé.' } }
    d.signe_nom = String(a.p_nom).trim(); d.signe_le = now(); d.statut = 'accepte'
    etat.t.notifications.push({ id: uid(), entreprise_id: d.entreprise_id, titre: 'Devis signé : ' + d.numero, corps: d.signe_nom + ' a signé le devis.', lue: false, created_at: now() })
    sauver(); return { data: null, error: null }
  }
  const u = etat.users.find(x => x.id === etat.session); if (!u) return { data: null, error: { message: 'Non connecté' } }
  if (nom === 'lien_signature') {
    const d = etat.t.documents.find(x => x.id === a.p_id)
    if (!d || !patron(d.entreprise_id)) return { data: null, error: { message: 'Accès refusé' } }
    if (d.type !== 'devis' || !d.emis_le) return { data: null, error: { message: "Le devis doit d'abord être émis." } }
    d.signature_token = d.signature_token ?? uid(); sauver(); return { data: d.signature_token, error: null }
  }
  if (nom === 'abonnement_actif') return { data: true, error: null }
  if (nom === 'suis_admin_artiko') { let ok = false; try { ok = localStorage.getItem('artiko-admin-demo') === '1' } catch { /* ignore */ } return { data: ok, error: null } }
  if (nom === 'admin_entreprises') return { data: adminDemo.ent, error: null }
  if (nom === 'admin_journal_liste') return { data: adminDemo.journal, error: null }
  if (nom === 'admin_modifier_abonnement') {
    const e = adminDemo.ent.find(x => x.id === a.p_entreprise); if (!e) return { data: null, error: { message: 'Entreprise introuvable' } }
    if (a.p_action === 'prolonger') { e.statut = e.statut === 'actif' ? 'actif' : 'essai'; e.essai_fin = new Date(Math.max(Date.now(), +new Date(e.essai_fin)) + a.p_jours * 864e5).toISOString() }
    else if (a.p_action === 'suspendre') e.statut = 'annule'; else e.statut = 'actif'
    adminDemo.journal.unshift({ created_at: now(), entreprise_nom: e.nom, detail: a.p_action === 'prolonger' ? `Essai prolongé de ${a.p_jours} jours` : a.p_action === 'suspendre' ? 'Compte suspendu (lecture seule)' : 'Compte activé' })
    return { data: null, error: null }
  }
  if (nom === 'creer_entreprise') {
    const E = uid(); etat.t.entreprises.push({ id: E, nom: a.p_nom, created_at: now() })
    etat.t.abonnements.push({ entreprise_id: E, plan_code: 'palier_1', periodicite: 'mensuel', statut: 'essai', essai_fin: new Date(Date.now() + 14 * 864e5).toISOString() })
    etat.t.membres.push({ id: uid(), entreprise_id: E, user_id: u.id, role: 'patron', prenom: a.p_prenom, nom: a.p_nom_patron, email: u.email, actif: true, created_at: now() })
    sauver(); return { data: E, error: null }
  }
  if (nom === 'inviter_salarie') {
    if (!patron(a.p_entreprise)) return { data: null, error: { message: 'Réservé au patron' } }
    const m = { id: uid(), entreprise_id: a.p_entreprise, user_id: null, role: 'salarie', fonction: 'ouvrier', chef_id: null, prenom: a.p_prenom, nom: a.p_nom, poste: a.p_poste, email: null, actif: true, created_at: now() }
    const e = verifierSalarie(m); if (e) return { data: null, error: { message: e } }
    etat.t.membres.push(m); palier(m.entreprise_id)
    const code = Array.from({ length: 10 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('')
    etat.t.invitations.push({ code, entreprise_id: m.entreprise_id, membre_id: m.id, utilisee: false, expire_le: new Date(Date.now() + 7 * 864e5).toISOString() })
    sauver(); return { data: code, error: null }
  }
  if (nom === 'inviter_assistant') {
    if (!patron(a.p_entreprise)) return { data: null, error: { message: 'Réservé au patron' } }
    const m = { id: uid(), entreprise_id: a.p_entreprise, user_id: null, role: 'assistant', droits: a.p_droits ?? [], prenom: a.p_prenom, nom: a.p_nom, poste: a.p_poste || null, email: null, actif: true, created_at: now() }
    etat.t.membres.push(m)
    const code = Array.from({ length: 10 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('')
    etat.t.invitations.push({ code, entreprise_id: m.entreprise_id, membre_id: m.id, utilisee: false, expire_le: new Date(Date.now() + 7 * 864e5).toISOString() })
    sauver(); return { data: code, error: null }
  }
  if (nom === 'rejoindre_entreprise') {
    const inv = etat.t.invitations.find(i => i.code === String(a.p_code).trim().toLowerCase() && !i.utilisee && new Date(i.expire_le) > new Date())
    if (!inv) return { data: null, error: { message: 'Code invalide ou expiré' } }
    const m = etat.t.membres.find(x => x.id === inv.membre_id && !x.user_id); if (!m) return { data: null, error: { message: 'Code déjà utilisé' } }
    m.user_id = u.id; m.email = u.email; inv.utilisee = true; sauver(); return { data: inv.entreprise_id, error: null }
  }
  if (nom === 'emettre_document' || nom === 'creer_avoir' || nom === 'devis_vers_facture') {
    const src = etat.t.documents.find(d => d.id === a.p_id || d.id === a.p_facture || d.id === a.p_devis)
    if (!src || !patron(src.entreprise_id)) return { data: null, error: { message: 'Réservé au patron' } }
    if (nom === 'emettre_document') {
      if (src.emis_le) return { data: null, error: { message: 'Document déjà émis' } }
      if (!src.client_id) return { data: null, error: { message: "Choisissez un client avant d'émettre" } }
      if (!etat.t.document_lignes.some(l => l.document_id === src.id)) return { data: null, error: { message: "Ajoutez au moins une ligne avant d'émettre" } }
      const an = new Date().getFullYear(); const pref = src.type === 'devis' ? 'DEV' : src.type === 'facture' ? 'FAC' : 'AV'
      const n = etat.t.documents.filter(d => d.entreprise_id === src.entreprise_id && d.type === src.type && d.emis_le).length + 1
      src.numero = `${pref}-${an}-${String(n).padStart(4, '0')}`; src.emis_le = now(); src.statut = 'envoye'; src.date_emission = iso(new Date()); src.annee = an
      const ent = etat.t.entreprises.find(x => x.id === src.entreprise_id) ?? {}, lg = etat.t.entreprise_legal.find(x => x.entreprise_id === src.entreprise_id) ?? {}
      const cl = etat.t.clients.find(x => x.id === src.client_id) ?? {}, chan = etat.t.chantiers.find(x => x.id === src.chantier_id)
      const chiffres = (v: unknown) => String(v ?? '').replace(/\D/g, ''), neuf = (v: unknown) => (chiffres(v).length >= 9 ? chiffres(v).slice(0, 9) : null)
      src.date_echeance = src.date_echeance ?? iso(new Date(Date.now() + (lg.delai_paiement_jours ?? 30) * 864e5))
      src.donnees_facture = {
        vendeur: { nom: ent.nom, siret: ent.siret ?? null, siren: neuf(ent.siret), tva: ent.tva_numero ?? null, adresse: ent.adresse ?? null, code_postal: ent.code_postal ?? null, ville: ent.ville ?? null, pays: 'FR',
          email: ent.email ?? null, telephone: ent.telephone ?? null, forme_juridique: lg.forme_juridique ?? null, capital_cents: lg.capital_cents ?? null, rcs: lg.rcs ?? null, regime_tva: lg.regime_tva ?? 'reel',
          option_debits: !!lg.option_debits, iban: lg.iban ?? null, bic: lg.bic ?? null, conditions_paiement: lg.conditions_paiement ?? null, mentions_recouvrement: lg.mentions_recouvrement ?? null },
        client: { nom: cl.nom, type: cl.type, siren: neuf(cl.siren) ?? neuf(cl.siret), siret: cl.siret ?? null, tva: cl.tva_numero ?? null, adresse: cl.adresse ?? null, code_postal: cl.code_postal ?? null, ville: cl.ville ?? null, pays: cl.pays ?? 'FR', email: cl.email ?? null },
        livraison: chan?.adresse && (chan.adresse !== cl.adresse || chan.code_postal !== cl.code_postal || chan.ville !== cl.ville) ? { adresse: chan.adresse, code_postal: chan.code_postal ?? null, ville: chan.ville ?? null, pays: 'FR' } : null }
      sauver(); return { data: src.numero, error: null }
    }
    if (nom === 'creer_avoir' && !(src.type === 'facture' && src.emis_le)) return { data: null, error: { message: "Un avoir se crée à partir d'une facture émise" } }
    if (nom === 'devis_vers_facture' && !(src.type === 'devis' && src.emis_le)) return { data: null, error: { message: 'La facture se crée à partir d\'un devis émis' } }
    const nid = uid()
    etat.t.documents.push({ ...src, id: nid, type: nom === 'creer_avoir' ? 'avoir' : 'facture', numero: null, emis_le: null, statut: 'brouillon', nature: 'standard', document_origine_id: src.id, date_emission: iso(new Date()), date_echeance: null, donnees_facture: null, hash: null, signature_token: null, signe_nom: null, signe_le: null, created_at: now() })
    etat.t.document_lignes.filter(l => l.document_id === src.id).forEach(l => etat.t.document_lignes.push({ ...l, id: uid(), document_id: nid }))
    sauver(); return { data: nid, error: null }
  }
  return { data: null, error: { message: 'Fonction inconnue' } }
}

function notifier(e: string) { const s = etat.session ? { user: { id: etat.session, email: etat.users.find(u => u.id === etat.session)?.email } } : null; ecouteurs.forEach(f => f(e, s)) }

export function creerClientDemo() {
  charger()
  return {
    from: (t: string) => new Requete(t), rpc: async (n: string, a: Row = {}) => rpc(n, a),
    functions: { invoke: async (_n: string, _o?: Row) => ({ data: { ok: true }, error: null }) },
    storage: { from: () => ({
      upload: async (chemin: string, blob: Blob) => { fichiersDemo.set(chemin, URL.createObjectURL(blob)); return { data: { path: chemin }, error: null } },
      remove: async (chemins: string[]) => { chemins.forEach(c => fichiersDemo.delete(c)); return { data: null, error: null } },
      createSignedUrl: async (chemin: string, _s?: number, _o?: unknown) => fichiersDemo.has(chemin) ? { data: { signedUrl: fichiersDemo.get(chemin)! }, error: null } : { data: null, error: { message: 'Fichier indisponible en démo (il disparaît au rechargement)' } } }) },
    auth: {
      getSession: async () => ({ data: { session: etat.session ? { user: { id: etat.session, email: etat.users.find(u => u.id === etat.session)?.email } } : null } }),
      onAuthStateChange: (f: (e: string, s: any) => void) => { ecouteurs.push(f); return { data: { subscription: { unsubscribe: () => { ecouteurs.splice(ecouteurs.indexOf(f), 1) } } } } },
      signInWithPassword: async ({ email, password }: Row) => {
        const u = etat.users.find(x => x.email === String(email).toLowerCase() && x.password === password)
        if (!u) return { data: {}, error: { message: 'E-mail ou mot de passe incorrect' } }
        etat.session = u.id; sauver(); notifier('SIGNED_IN'); return { data: { session: {} }, error: null }
      },
      signUp: async ({ email, password }: Row) => {
        if (etat.users.some(x => x.email === String(email).toLowerCase())) return { data: {}, error: { message: 'Cette adresse e-mail est déjà utilisée' } }
        const u = { id: uid(), email: String(email).toLowerCase(), password }; etat.users.push(u); etat.session = u.id; sauver(); notifier('SIGNED_IN')
        return { data: { session: {} }, error: null }
      },
      signInWithOAuth: async () => ({ data: {}, error: { message: 'Connexion Google indisponible dans la démo' } }),
      signOut: async () => { etat.session = null; sauver(); notifier('SIGNED_OUT'); return { error: null } },
    },
  }
}
