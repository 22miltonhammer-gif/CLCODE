import { useSyncExternalStore } from 'react'

/* Chrome and Edge offer to install a web app once, early on. The offer is kept until someone wants it. */
type Offer = Event & { prompt: () => Promise<unknown> }
let offer: Offer | null = null
const listeners = new Set<() => void>()
const change = (o: Offer | null) => { offer = o; listeners.forEach((l) => l()) }
if (typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); change(e as Offer) })
  addEventListener('appinstalled', () => change(null))
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l) }

/** Opens the browser's install question, or nothing where that isn't possible. */
export function useInstall() {
  const now = useSyncExternalStore(subscribe, () => offer)
  return now && (() => { void now.prompt(); change(null) })
}
