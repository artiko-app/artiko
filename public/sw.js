// Service worker minimal : sert uniquement à rendre l'appli installable. Il ne met rien en cache.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
