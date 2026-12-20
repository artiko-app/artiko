import { ReactNode, useState } from 'react'
import { Link } from 'react-router-dom'
import { sousIos } from './InstallerAppli'

/* Petits dessins des écrans du téléphone : le rond jaune montre où toucher. */
const Tel = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 240 420" role="img" className="guide-dessin">
    <rect x="6" y="4" width="228" height="412" rx="30" fill="#0b0c10" stroke="#3a3f4b" strokeWidth="4" />
    <rect x="16" y="16" width="208" height="388" rx="22" fill="#15171c" />
    {children}
  </svg>
)
const Rond = ({ x, y, r = 16, w, h }: { x: number; y: number; r?: number; w?: number; h?: number }) => (
  w && h
    ? <rect x={x} y={y} width={w} height={h} rx="10" fill="none" stroke="#fbbf24" strokeWidth="3.5" className="guide-rond" />
    : <circle cx={x} cy={y} r={r} fill="none" stroke="#fbbf24" strokeWidth="3.5" className="guide-rond" />
)
const T = ({ x, y, t, s = 11, c = '#e5e7eb', a = 'start', g = 400 }: { x: number; y: number; t: string; s?: number; c?: string; a?: 'start' | 'middle' | 'end'; g?: number }) =>
  <text x={x} y={y} fontSize={s} fill={c} textAnchor={a} fontWeight={g} fontFamily="system-ui, sans-serif">{t}</text>
const Icone = ({ x, y, s = 36 }: { x: number; y: number; s?: number }) => (
  <g><rect x={x} y={y} width={s} height={s} rx={s * 0.24} fill="#3b82f6" /><text x={x + s / 2} y={y + s * 0.7} fontSize={s * 0.58} fontWeight="800" fill="#fff" textAnchor="middle" fontFamily="system-ui, sans-serif">A</text></g>
)
const Page = ({ y0 }: { y0: number }) => (
  <g>
    <rect x="16" y={y0} width="208" height="60" fill="#12203d" />
    <Icone x={26} y={y0 + 12} s={24} /><T x={58} y={y0 + 29} t="Artiko" s={13} g={800} c="#fff" />
    <rect x="28" y={y0 + 84} width="140" height="12" rx="6" fill="#e5e7eb" opacity=".85" />
    <rect x="28" y={y0 + 104} width="184" height="8" rx="4" fill="#6b7280" /><rect x="28" y={y0 + 120} width="160" height="8" rx="4" fill="#6b7280" />
    <rect x="28" y={y0 + 148} width="120" height="30" rx="10" fill="#3b82f6" />
  </g>
)
const Accueil = ({ rond }: { rond: boolean }) => (
  <g>
    <rect x="16" y="16" width="208" height="388" rx="22" fill="url(#fond)" />
    <defs><linearGradient id="fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1e3a8a" /><stop offset="1" stopColor="#0f172a" /></linearGradient></defs>
    {[0, 1, 2, 3].flatMap(l => [0, 1, 2, 3].map(c => (l === 1 && c === 2) ? null :
      <rect key={`${l}${c}`} x={34 + c * 47} y={60 + l * 70} width="34" height="34" rx="9" fill="#ffffff" opacity=".22" />))}
    <Icone x={34 + 2 * 47} y={60 + 70} s={34} /><T x={34 + 2 * 47 + 17} y={60 + 70 + 48} t="Artiko" s={9} a="middle" c="#fff" />
    {rond && <Rond x={34 + 2 * 47 + 17} y={60 + 70 + 17} r={30} />}
  </g>
)
const Autorisation = ({ ios }: { ios: boolean }) => (
  <g>
    <Page y0={40} />
    <rect x="16" y="16" width="208" height="388" rx="22" fill="#000" opacity=".55" />
    <rect x="34" y="140" width="172" height="150" rx={ios ? 16 : 22} fill={ios ? '#2c2c2e' : '#2b2d33'} />
    <T x={120} y={172} t={ios ? '« Artiko » souhaite vous' : 'Autoriser Artiko à'} a="middle" s={11} g={700} c="#fff" />
    <T x={120} y={188} t={ios ? 'envoyer des notifications' : 'envoyer des notifications ?'} a="middle" s={11} g={700} c="#fff" />
    <T x={120} y={214} t="Pour te prévenir des nouveautés" a="middle" s={9} c="#9ca3af" /><T x={120} y={227} t="de tes chantiers." a="middle" s={9} c="#9ca3af" />
    <rect x="46" y="244" width="70" height="30" rx="14" fill="#3f424a" /><T x={81} y={263} t={ios ? 'Refuser' : 'Bloquer'} a="middle" s={11} c="#fff" />
    <rect x="124" y="244" width="70" height="30" rx="14" fill="#3b82f6" /><T x={159} y={263} t="Autoriser" a="middle" s={11} g={700} c="#fff" />
    <Rond x={120} y={240} w={82} h={38} />
  </g>
)

const ANDROID: { titre: string; texte: string; dessin: ReactNode }[] = [
  { titre: 'Ouvre le menu de Chrome', texte: 'Ouvre le lien du mail dans Chrome. Touche les trois points en haut à droite.',
    dessin: <Tel><rect x="16" y="16" width="208" height="46" fill="#202124" /><rect x="26" y="26" width="150" height="26" rx="13" fill="#3c4043" /><T x={40} y={43} t="artikoapp.fr" s={11} /><circle cx="196" cy="34" r="2" fill="#e5e7eb" /><circle cx="196" cy="39" r="2" fill="#e5e7eb" /><circle cx="196" cy="44" r="2" fill="#e5e7eb" /><Page y0={62} /><Rond x={196} y={39} r={17} /></Tel> },
  { titre: 'Touche « Installer l’application »', texte: 'Dans la liste, cherche « Installer l’application ». Sur certains téléphones : « Ajouter à l’écran d’accueil ».',
    dessin: <Tel><Page y0={62} /><rect x="60" y="30" width="158" height="252" rx="12" fill="#2b2d33" stroke="#3c4043" />{['Nouvel onglet', 'Onglet privé', 'Historique', 'Téléchargements', 'Favoris'].map((t, i) => <T key={t} x={74} y={56 + i * 26} t={t} s={11} />)}<rect x="62" y="172" width="154" height="30" fill="#1e3a8a" opacity=".6" /><T x={74} y={192} t="Installer l’application" s={11} g={700} c="#fff" />{['Partager…', 'Rechercher'].map((t, i) => <T key={t} x={74} y={226 + i * 26} t={t} s={11} />)}<Rond x={60} y={170} w={158} h={34} /></Tel> },
  { titre: 'Confirme avec « Installer »', texte: 'Une petite fenêtre s’ouvre. Touche « Installer ». Ça prend quelques secondes.',
    dessin: <Tel><Page y0={62} /><rect x="16" y="16" width="208" height="388" rx="22" fill="#000" opacity=".5" /><rect x="30" y="150" width="180" height="130" rx="20" fill="#2b2d33" /><Icone x={44} y={166} s={36} /><T x={90} y={188} t="Installer l’appli ?" s={12} g={700} c="#fff" /><T x={90} y={204} t="Artiko · artikoapp.fr" s={9} c="#9ca3af" /><rect x="52" y="236" width="70" height="28" rx="14" fill="#3f424a" /><T x={87} y={254} t="Annuler" a="middle" s={11} /><rect x="130" y="236" width="70" height="28" rx="14" fill="#3b82f6" /><T x={165} y={254} t="Installer" a="middle" s={11} g={700} c="#fff" /><Rond x={128} y={232} w={76} h={36} /></Tel> },
  { titre: 'Ouvre Artiko depuis l’icône', texte: 'L’icône bleue « A » est maintenant sur ton écran d’accueil. Ouvre toujours Artiko par cette icône.',
    dessin: <Tel><Accueil rond /></Tel> },
  { titre: 'Active les notifications', texte: 'À la première ouverture, touche « Activer » dans le bandeau, puis « Autoriser ». Tu seras prévenu des nouveautés.',
    dessin: <Tel><Autorisation ios={false} /></Tel> },
]

const IPHONE: { titre: string; texte: string; dessin: ReactNode }[] = [
  { titre: 'Ouvre le lien dans Safari', texte: 'Il faut utiliser Safari (pas Chrome). Touche le bouton Partager : un carré avec une flèche vers le haut, en bas de l’écran.',
    dessin: <Tel><Page y0={20} /><rect x="16" y="352" width="208" height="52" fill="#202124" /><T x={120} y={346} t="artikoapp.fr" a="middle" s={10} c="#9ca3af" />
      <path d="M36 378 l-8 8 l8 8" stroke="#60a5fa" strokeWidth="3" fill="none" /><path d="M72 378 l8 8 l-8 8" stroke="#60a5fa" strokeWidth="3" fill="none" />
      <g stroke="#60a5fa" strokeWidth="3" fill="none"><path d="M120 386 v-18 m-6 6 l6 -6 l6 6" /><path d="M112 378 h-4 v22 h24 v-22 h-4" /></g>
      <rect x="160" y="376" width="16" height="16" rx="3" stroke="#60a5fa" strokeWidth="3" fill="none" /><rect x="192" y="376" width="16" height="16" rx="3" stroke="#60a5fa" strokeWidth="3" fill="none" /><Rond x={120} y={385} r={20} /></Tel> },
  { titre: 'Choisis « Sur l’écran d’accueil »', texte: 'Fais défiler la liste vers le haut avec le doigt, jusqu’à « Sur l’écran d’accueil ».',
    dessin: <Tel><Page y0={20} /><rect x="16" y="120" width="208" height="284" rx="22" fill="#2c2c2e" /><T x={120} y={146} t="Artiko" a="middle" s={12} g={700} c="#fff" /><T x={120} y={160} t="artikoapp.fr" a="middle" s={9} c="#9ca3af" />{['Copier', 'Ajouter aux favoris', 'Ajouter à la liste de lecture'].map((t, i) => <g key={t}><rect x="28" y={176 + i * 38} width="184" height="34" rx="10" fill="#3a3a3c" /><T x={40} y={198 + i * 38} t={t} s={11} /></g>)}<rect x="28" y="292" width="184" height="34" rx="10" fill="#3a3a3c" /><T x={40} y={314} t="Sur l’écran d’accueil" s={11} g={700} c="#fff" /><rect x="190" y="299" width="16" height="16" rx="3" stroke="#e5e7eb" strokeWidth="2" fill="none" /><path d="M198 303 v8 m-4 -4 h8" stroke="#e5e7eb" strokeWidth="2" /><Rond x={26} y={290} w={188} h={38} /></Tel> },
  { titre: 'Touche « Ajouter »', texte: 'Le nom « Artiko » est déjà rempli. Touche « Ajouter » en haut à droite.',
    dessin: <Tel><rect x="16" y="16" width="208" height="388" rx="22" fill="#1c1c1e" /><T x={30} y={52} t="Annuler" s={11} c="#60a5fa" /><T x={120} y={52} t="Écran d’accueil" a="middle" s={10} g={700} c="#fff" /><T x={210} y={52} t="Ajouter" a="end" s={11} g={700} c="#60a5fa" /><rect x="28" y="84" width="184" height="64" rx="12" fill="#2c2c2e" /><Icone x={38} y={94} s={44} /><T x={92} y={113} t="Artiko" s={13} g={700} c="#fff" /><T x={92} y={130} t="artikoapp.fr" s={10} c="#9ca3af" /><T x={34} y={176} t="Une icône sera ajoutée à ton écran d’accueil." s={9} c="#9ca3af" /><Rond x={168} y={36} w={50} h={26} /></Tel> },
  { titre: 'Ouvre Artiko depuis l’icône', texte: 'L’icône bleue « A » est sur ton écran d’accueil. Ouvre toujours Artiko par cette icône.',
    dessin: <Tel><Accueil rond /></Tel> },
  { titre: 'Active les notifications', texte: 'À la première ouverture, touche « Activer » dans le bandeau, puis « Autoriser ». Sur iPhone, ça marche seulement depuis l’icône.',
    dessin: <Tel><Autorisation ios /></Tel> },
]

/** Guide pas à pas, avec des dessins, pour installer Artiko sur Android ou iPhone. */
export default function GuideInstall({ retour = '/' }: { retour?: string }) {
  const [tel, setTel] = useState<'android' | 'iphone'>(sousIos() ? 'iphone' : 'android')
  const etapes = tel === 'android' ? ANDROID : IPHONE
  return <div className="guide">
    <h1>Installer Artiko sur ton téléphone</h1>
    <p className="sous">5 étapes, 2 minutes. Une fois installée, Artiko s’ouvre comme une vraie appli, avec ses notifications.</p>
    <div className="guide-onglets">
      <button className={tel === 'android' ? 'primaire' : ''} onClick={() => setTel('android')}>Android</button>
      <button className={tel === 'iphone' ? 'primaire' : ''} onClick={() => setTel('iphone')}>iPhone</button>
    </div>
    {etapes.map((e, i) => <section key={tel + i} className="guide-etape">
      <div className="guide-num">{i + 1}</div>
      <div className="guide-texte"><h2>{e.titre}</h2><p>{e.texte}</p></div>
      {e.dessin}
    </section>)}
    <Link className="lien" to={retour}>← Retour</Link>
  </div>
}
