// Service worker : rend l'appli installable et affiche les notifications push. Il ne met rien en cache.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})

self.addEventListener('push', e => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { /* message vide */ }
  e.waitUntil(self.registration.showNotification(d.titre || 'Artiko', {
    body: d.texte || '', icon: '/icon-192.png', badge: '/icon-192.png', data: { url: d.url || '/' },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || '/'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(liste => {
    for (const c of liste) { if ('focus' in c) { if ('navigate' in c) c.navigate(url); return c.focus() } }
    return self.clients.openWindow(url)
  }))
})
