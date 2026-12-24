import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { modeDemo } from './lib/supabase'
import { SessionProvider } from './lib/session'
import App from './App'
import { DialoguesProvider } from './lib/dialogues'
import './styles.css'

// La démo tourne dans un cadre isolé : routage en mémoire (pas d'URL à gérer).
const Routeur = modeDemo ? ({ children }: { children: React.ReactNode }) => <MemoryRouter initialEntries={[/^\/signer\//.test(window.location.pathname) ? window.location.pathname : '/']}>{children}</MemoryRouter> : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Routeur>
      <SessionProvider>
        <DialoguesProvider><App /></DialoguesProvider>
      </SessionProvider>
    </Routeur>
  </React.StrictMode>
)

// Rend l'appli installable sur téléphone (le fichier ne met rien en cache).
if ('serviceWorker' in navigator && !modeDemo && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {})

if (!modeDemo && import.meta.env.PROD) import('./lib/miseAJour').then(m => m.surveillerMiseAJour())
