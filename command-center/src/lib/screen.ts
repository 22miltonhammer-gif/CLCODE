/**
 * Sizes the app when it is installed on an iPhone. iOS gets this wrong in two ways:
 * - it reports a height that is off by the status bar, while the app does fill the screen;
 * - it starts the app below the status bar (the top inset is then 0) but keeps the full height.
 * Either one pushes the tab bar off the screen, so the height comes from the screen and the inset.
 */
const SEEN = 'top-inset'
let probe: HTMLElement | null = null

function insetTop() {
  return Math.round(probe?.getBoundingClientRect().height ?? 0)
}

function height() {
  const long = Math.max(screen.width, screen.height)
  const short = Math.min(screen.width, screen.height)
  if (matchMedia('(orientation: landscape)').matches) return short
  const top = insetTop()
  if (top > 0) {
    try { localStorage.setItem(SEEN, String(top)) } catch { /* private mode */ }
    return long
  }
  // Phones with a home button have no inset; their bar is part of the page's own height.
  if (long / short < 2) return Math.min(innerHeight, long)
  let bar = 47
  try { bar = Number(localStorage.getItem(SEEN)) || bar } catch { /* private mode */ }
  return Math.min(innerHeight, long - bar)
}

export function fitScreen() {
  const installed = (navigator as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  if (!installed || !/iPhone/.test(navigator.userAgent)) return
  const root = document.documentElement
  probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none'
  document.body.append(probe)
  const fit = () => {
    // The keyboard shrinks the page for a moment; that is handled by useKeyboard.
    if (document.activeElement instanceof HTMLInputElement) return
    root.style.setProperty('--screen-h', `${height()}px`)
  }
  fit()
  root.classList.add('full-screen')
  // The inset can change without any resize event.
  new ResizeObserver(fit).observe(probe)
  addEventListener('resize', fit)
  addEventListener('pageshow', fit)
  addEventListener('focusout', () => setTimeout(fit, 350))
  document.addEventListener('visibilitychange', () => { fit(); setTimeout(fit, 500) })
}

/** Shown in Settings, to tell from a screenshot what iOS reported. */
export function screenReport() {
  const app = document.querySelector('.app')?.getBoundingClientRect()
  return [`screen ${screen.width}×${screen.height}`, `page ${innerHeight}`, `app ${Math.round(app?.height ?? 0)}`, `top ${probe ? insetTop() : 'n/a'}`].join(', ')
}
