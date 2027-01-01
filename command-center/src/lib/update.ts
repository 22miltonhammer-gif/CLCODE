/**
 * iOS keeps an installed app alive for days, so it looks for a new version each time it comes to
 * the front. The new one takes over then, never while something is being typed or edited.
 */
let waiting = false
let reg: ServiceWorkerRegistration | undefined

export function autoUpdate() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // Back from signing in: the plain address is the one that works offline.
  if (location.search === '?signin') history.replaceState(null, '', location.pathname)
  const sw = navigator.serviceWorker
  const updating = !!sw.controller
  let shown = performance.now()
  const busy = () => !!document.querySelector('input:focus, [role=dialog], [data-draft]')
  const apply = () => { if (waiting && !busy()) location.reload() }
  sw.addEventListener('controllerchange', () => {
    if (!updating) return
    waiting = true
    if (document.hidden || performance.now() - shown < 8000) apply()
  })
  void sw.register('./sw.js', { updateViaCache: 'none' }).then((r) => {
    reg = r
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return apply()
      shown = performance.now()
      r.update().catch(() => {})
    })
  }).catch(() => {})
}

export type UpdateState = 'checking' | 'current' | 'ready' | 'signin' | 'offline' | 'failed'

/** Looks for a new version now, and says why if it can't get one. */
export async function checkUpdate(): Promise<UpdateState> {
  if (waiting) return 'ready'
  if (!navigator.onLine) return 'offline'
  let source: string
  try {
    // The site sits behind a Netlify login. Once that expires this answers with a login page.
    const res = await fetch('./sw.js', { cache: 'no-store', redirect: 'manual' })
    if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) return 'signin'
    if (!res.ok) return 'failed'
    if (!/javascript/.test(res.headers.get('content-type') ?? '')) return 'signin'
    source = await res.text()
  } catch {
    return 'offline'
  }
  const latest = /cc-[0-9a-f]{12}/.exec(source)?.[0]
  if (!latest) return 'signin'
  const isHere = async () => (await caches.keys()).includes(latest) && !reg?.installing && !reg?.waiting
  if (await isHere()) return waiting ? 'ready' : 'current'
  await reg?.update().catch(() => {})
  for (let i = 0; i < 40 && !waiting; i++) await new Promise((r) => setTimeout(r, 250))
  return waiting ? 'ready' : 'failed'
}

export const restart = () => location.reload()
/** Skips the offline copy, so Netlify can show its login page. */
export const signIn = () => location.assign('./?signin')
