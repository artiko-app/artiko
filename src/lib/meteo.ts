// Météo en temps réel d'un chantier : géocodage (adresse officielle française) + prévisions Open-Meteo, sans clé.
export interface Lieu { lat: number; lon: number }
export interface Prevision {
  maintenant: { temp: number; ressenti: number; code: number; vent: number; pluie: number; heure: string }
  heures: { t: string; temp: number; code: number; pluie: number | null; vent: number }[]
  jours: { jour: string; code: number; max: number; min: number; pluie: number | null; mm: number }[]
}

const CODES: [number[], string, string][] = [
  [[0], '☀️', 'Ciel dégagé'], [[1], '🌤️', 'Plutôt dégagé'], [[2], '⛅', 'Nuageux par moments'], [[3], '☁️', 'Couvert'],
  [[45, 48], '🌫️', 'Brouillard'], [[51, 53, 55, 56, 57], '🌦️', 'Bruine'], [[61, 63, 80, 81], '🌧️', 'Pluie'],
  [[65, 82], '🌧️', 'Forte pluie'], [[66, 67], '🌧️', 'Pluie verglaçante'], [[71, 73, 75, 77, 85, 86], '❄️', 'Neige'],
  [[95, 96, 99], '⛈️', 'Orage'],
]
export const iconeMeteo = (code: number) => CODES.find(c => c[0].includes(code))?.[1] ?? '🌡️'
export const libelleMeteo = (code: number) => CODES.find(c => c[0].includes(code))?.[2] ?? 'Météo'

function lireCache<T>(cle: string): T | null { try { const v = localStorage.getItem(cle); return v ? JSON.parse(v) as T : null } catch { return null } }
function ecrireCache(cle: string, v: unknown) { try { localStorage.setItem(cle, JSON.stringify(v)) } catch { /* rien */ } }

export async function localiser(c: { adresse?: string | null; code_postal?: string | null; ville?: string | null }): Promise<Lieu | null> {
  const q = [c.adresse, c.code_postal, c.ville].filter(Boolean).join(' ').trim()
  if (!q) return null
  const cle = 'artiko-geo:' + q.toLowerCase()
  const deja = lireCache<Lieu>(cle); if (deja) return deja
  try {
    const r = await (await fetch('https://api-adresse.data.gouv.fr/search/?limit=1&q=' + encodeURIComponent(q))).json()
    const [lon, lat] = r.features?.[0]?.geometry?.coordinates ?? []
    if (typeof lat === 'number') { const l = { lat, lon }; ecrireCache(cle, l); return l }
  } catch { /* on essaie l'autre service */ }
  try {
    if (!c.ville) return null
    const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&countryCode=FR&name=' + encodeURIComponent(c.ville))).json()
    const p = r.results?.[0]
    if (p) { const l = { lat: p.latitude, lon: p.longitude }; ecrireCache(cle, l); return l }
  } catch { /* rien */ }
  return null
}

export async function prevision(l: Lieu): Promise<Prevision> {
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + l.lat + '&longitude=' + l.lon +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation' +
    '&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum' +
    '&timezone=auto&forecast_days=7&wind_speed_unit=kmh'
  const r = await (await fetch(u)).json()
  if (!r.current || !r.hourly || !r.daily) throw new Error('Météo indisponible')
  return {
    maintenant: { temp: r.current.temperature_2m, ressenti: r.current.apparent_temperature, code: r.current.weather_code,
      vent: r.current.wind_speed_10m, pluie: r.current.precipitation, heure: r.current.time },
    heures: r.hourly.time.map((t: string, i: number) => ({ t, temp: r.hourly.temperature_2m[i], code: r.hourly.weather_code[i],
      pluie: r.hourly.precipitation_probability?.[i] ?? null, vent: r.hourly.wind_speed_10m[i] })),
    jours: r.daily.time.map((jour: string, i: number) => ({ jour, code: r.daily.weather_code[i], max: r.daily.temperature_2m_max[i],
      min: r.daily.temperature_2m_min[i], pluie: r.daily.precipitation_probability_max?.[i] ?? null, mm: r.daily.precipitation_sum[i] ?? 0 })),
  }
}
