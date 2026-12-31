import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadWide } from './lib/foods'
import { fitScreen } from './lib/screen'
import { load } from './lib/store'
import './index.css'

fitScreen()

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
