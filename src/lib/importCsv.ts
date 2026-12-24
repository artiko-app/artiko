// Lecture d'un fichier CSV (Excel français ou international) : séparateur « ; », « , » ou tabulation, guillemets gérés.
export function lireCsv(texte: string): Record<string, string>[] {
  const brut = texte.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n').filter(l => l.trim())
  if (brut.length < 2) return []
  const sep = [';', '\t', ','].map(s => [s, brut[0].split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const decouper = (l: string) => {
    const r: string[] = []; let cur = ''; let q = false
    for (let i = 0; i < l.length; i++) {
      const c = l[i]
      if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++ } else q = !q } else if (c === sep && !q) { r.push(cur); cur = '' } else cur += c
    }
    r.push(cur); return r.map(x => x.trim())
  }
  const titres = decouper(brut[0]).map(t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim())
  return brut.slice(1).map(l => { const v = decouper(l); const o: Record<string, string> = {}; titres.forEach((t, i) => { o[t] = v[i] ?? '' }); return o })
}
