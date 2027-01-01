import { useSyncExternalStore } from 'react'

/**
 * Whether there is room for the desktop layout. A phone on its side is wide enough too, so the screen
 * itself has to be bigger than a phone's. Narrow windows on a computer get the phone layout.
 */
const query = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px)') : null
export const isWide = () => !!query?.matches && Math.min(screen.width, screen.height) >= 600
const subscribe = (l: () => void) => {
  query?.addEventListener('change', l)
  return () => query?.removeEventListener('change', l)
}
export const useWide = () => useSyncExternalStore(subscribe, isWide)
