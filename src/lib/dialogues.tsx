import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'

// Fenêtres de validation aux couleurs d'Artiko (à la place des fenêtres du navigateur).
export interface OptionsConfirmer { titre: string; texte?: string; attention?: string; bouton?: string; danger?: boolean; double?: boolean }
interface Ouvert { type: 'confirmer' | 'informer' | 'saisir'; titre: string; texte?: string; attention?: string; bouton: string; danger?: boolean; double?: boolean; valeur?: string; fin: (v: unknown) => void }
interface Ctx {
  confirmer: (o: OptionsConfirmer) => Promise<boolean>
  informer: (titre: string, texte?: string) => Promise<void>
  saisir: (titre: string, valeur?: string, bouton?: string) => Promise<string | null>
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useDialogues = () => useContext(C)

export function DialoguesProvider({ children }: { children: ReactNode }) {
  const [d, setD] = useState<Ouvert | null>(null)
  const [saisie, setSaisie] = useState('')
  const champ = useRef<HTMLInputElement>(null)
  const [etape, setEtape] = useState<1 | 2>(1)

  const ouvrir = useCallback(<T,>(o: Omit<Ouvert, 'fin'>) => new Promise<T>(res => {
    setSaisie(o.valeur ?? ''); setEtape(1); setD({ ...o, fin: v => res(v as T) })
  }), [])
  const ctx: Ctx = {
    confirmer: o => ouvrir<boolean>({ type: 'confirmer', titre: o.titre, texte: o.texte, attention: o.attention, bouton: o.bouton ?? 'Valider', danger: o.danger, double: o.double }),
    informer: (titre, texte) => ouvrir<void>({ type: 'informer', titre, texte, bouton: 'OK' }),
    saisir: (titre, valeur, bouton) => ouvrir<string | null>({ type: 'saisir', titre, valeur, bouton: bouton ?? 'Valider' }),
  }
  function fermer(v: unknown) { d?.fin(v); setD(null) }
  const annuler = () => fermer(d?.type === 'confirmer' ? false : d?.type === 'saisir' ? null : undefined)
  const valider = () => { if (d?.type === 'confirmer' && d.double && etape === 1) { setEtape(2); return } fermer(d?.type === 'confirmer' ? true : d?.type === 'saisir' ? saisie.trim() || null : undefined) }
  useEffect(() => { if (d?.type === 'saisir') setTimeout(() => champ.current?.select(), 50) }, [d])
  useEffect(() => {
    if (!d) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') annuler() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  return <C.Provider value={ctx}>{children}
    {d && <>
      <div className="dlg-voile" onClick={annuler} />
      <div className="dlg" role="dialog" aria-modal="true" aria-label={d.titre}>
        <button className="fermer-fiche" aria-label="Fermer sans enregistrer" onClick={annuler}>✕</button>
        {etape === 2 ? <>
          <b className="dlg-titre">Dernière vérification</b>
          <p className="dlg-texte">Tu es sûr ? {d.titre.replace(/ \?$/, '')} ne pourra pas être récupéré.</p></> : <>
          <b className="dlg-titre">{d.titre}</b>
          {d.texte && <p className="dlg-texte">{d.texte}</p>}</>}
        {d.type === 'saisir' && <input ref={champ} className="dlg-champ" value={saisie} onChange={e => setSaisie(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') valider() }} />}
        {etape === 1 && d.attention && <div className="dlg-attention">⚠️ {d.attention}</div>}
        <div className="dlg-boutons">
          <button className={d.danger ? 'danger-plein' : 'primaire'} onClick={valider}>{d.type === 'informer' ? d.bouton : etape === 2 ? '✔ Oui, supprimer' : '✔ ' + d.bouton}</button>
          {d.type !== 'informer' && <button onClick={annuler}>✕ Annuler</button>}
        </div>
      </div>
    </>}
  </C.Provider>
}
