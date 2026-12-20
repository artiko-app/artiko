/** Recharge l'appli toute seule quand une nouvelle version est en ligne (au retour sur l'appli, jamais pendant une saisie). */
const script = () => document.querySelector<HTMLScriptElement>('script[src*="/assets/index-"]')?.getAttribute('src') ?? null

export function surveillerMiseAJour() {
  const actuel = script(); if (!actuel) return
  let attente = false
  async function verifier() {
    try {
      const html = await (await fetch('/?v=' + Date.now(), { cache: 'no-store' })).text()
      const nouveau = html.match(/\/assets\/index-[\w-]+\.js/)?.[0]
      if (!nouveau || actuel!.endsWith(nouveau)) { attente = false; return }
      const a = document.activeElement
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { attente = true; return }   // pas pendant qu'il écrit
      window.location.reload()
    } catch { /* hors ligne : on réessaiera */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifier() })
  window.addEventListener('focus', verifier)
  window.addEventListener('focusout', () => { if (attente) setTimeout(verifier, 400) })
  setInterval(verifier, 5 * 60 * 1000)
}
