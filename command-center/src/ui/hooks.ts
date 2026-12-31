import { useEffect, useRef, useState } from 'react'
import { dayOf } from '../lib/time'

/** Re-renders on each wall-clock second, and at once when the app returns to the front. */
export function useClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let id = 0
    const run = () => {
      clearTimeout(id)
      setNow(Date.now())
      if (!document.hidden) id = window.setTimeout(run, 1000 - (Date.now() % 1000) + 5)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', run) }
  }, [])
  return now
}

/** Today's date; changes only at midnight CET. */
export function useToday() {
  const [day, setDay] = useState(() => dayOf(Date.now()))
  useEffect(() => {
    const check = () => setDay(dayOf(Date.now()))
    const id = setInterval(check, 5000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])
  return day
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => setOnline(navigator.onLine)
    addEventListener('online', f)
    addEventListener('offline', f)
    return () => { removeEventListener('online', f); removeEventListener('offline', f) }
  }, [])
  return online
}

type Battery = EventTarget & { level: number; charging: boolean }
/** Null on iPhone: Safari doesn't share battery level with web apps. */
export function useBattery() {
  const [state, setState] = useState<{ level: number; charging: boolean } | null>(null)
  useEffect(() => {
    let battery: Battery | undefined
    let gone = false
    const f = () => battery && setState({ level: battery.level, charging: battery.charging })
    void (navigator as { getBattery?: () => Promise<Battery> }).getBattery?.().then((b) => {
      if (gone) return
      battery = b
      f()
      b.addEventListener('levelchange', f)
      b.addEventListener('chargingchange', f)
    }).catch(() => {})
    return () => {
      gone = true
      battery?.removeEventListener('levelchange', f)
      battery?.removeEventListener('chargingchange', f)
    }
  }, [])
  return state
}

/**
 * iOS slides the page under the keyboard instead of resizing it. This pins the app to the
 * part of the screen that is still visible, so the input sits right on top of the keys.
 */
export function useKeyboard() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    const f = () => {
      const up = root.clientHeight - vv.height > 120 && vv.scale < 1.05
      setOpen(up)
      if (up) {
        root.style.setProperty('--app-h', `${vv.height}px`)
        root.style.setProperty('--app-y', `${vv.offsetTop}px`)
      } else {
        root.style.removeProperty('--app-h')
        root.style.removeProperty('--app-y')
      }
    }
    vv.addEventListener('resize', f)
    vv.addEventListener('scroll', f)
    return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f) }
  }, [])
  return open
}

/** Counts from the last shown number to the new one, in step with the goal bars. */
export function useCountTo(target: number, ms = 700) {
  const [shown, setShown] = useState(target)
  const now = useRef(target)
  useEffect(() => {
    const from = now.current
    if (from === target) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let id = 0
    const step = (t: number) => {
      const k = still ? 1 : Math.max(0, Math.min(1, (t - start) / ms))
      now.current = Math.round(from + (target - from) * (1 - (1 - k) ** 3))
      setShown(now.current)
      if (k < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [target, ms])
  return shown
}
