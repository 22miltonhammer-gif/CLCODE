import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadWide } from './lib/foods'
import { load } from './lib/store'
import './index.css'

// Installed on an iPhone, iOS sometimes reports a height that is off by the status bar, which pushes
// the tab bar off the screen. The app always fills the screen there, so it uses the screen's own size.
if ((navigator as { standalone?: boolean }).standalone && /iPhone/.test(navigator.userAgent)) {
  const root = document.documentElement
  const landscape = matchMedia('(orientation: landscape)')
  const fit = () => root.style.setProperty('--screen-h',
    `${landscape.matches ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height)}px`)
  fit()
  root.classList.add('full-screen')
  landscape.addEventListener('change', fit)
}

// The big food list loads after the first paint, so it never slows the launch.
void load().then(() => setTimeout(() => void loadWide().catch(() => {}), 600))
createRoot(document.getElementById('root')!).render(<App />)

// iOS keeps an installed app alive for days, so it looks for a new version each time it comes to
// the front. The new one takes over then, never while something is being typed or edited.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const sw = navigator.serviceWorker
  const updating = !!sw.controller
  let shown = performance.now()
  let waiting = false
  const busy = () => !!document.querySelector('input:focus, [role=dialog], [data-draft]')
  const apply = () => { if (waiting && !busy()) location.reload() }
  sw.addEventListener('controllerchange', () => {
    if (!updating) return
    waiting = true
    if (document.hidden || performance.now() - shown < 8000) apply()
  })
  void sw.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return apply()
      shown = performance.now()
      reg.update().catch(() => {})
    })
  }).catch(() => {})
}
