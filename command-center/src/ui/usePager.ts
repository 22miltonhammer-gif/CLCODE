import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import type { TabBarHandle } from './TabBar'

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Swipes between pages. One number, `at`, places both the pages and the lens in the same
 * frame, so neither can trail the other. Native scrolling moves pages ahead of script on
 * iOS, which is what made the lens lag. Vertical scrolling stays native.
 */
export function usePager(count: number, bar: RefObject<TabBarHandle | null>, onSettle: (i: number) => void) {
  const track = useRef<HTMLDivElement>(null)
  const at = useRef(0)
  const home = useRef(0)
  const timer = useRef(0)
  const drag = useRef<{ id: number; x: number; y: number; from: number; on: boolean; row: boolean; trail: [number, number][] } | null>(null)
  const swiped = useRef(false)

  useEffect(() => () => clearTimeout(timer.current), [])

  const place = useCallback((to: number) => {
    at.current = to
    const el = track.current!
    el.style.transition = 'none'
    el.style.transform = `translate3d(${-to * 100}%,0,0)`
    bar.current?.place(to)
  }, [bar])

  const finish = useCallback((to: number, ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { bar.current?.moving(false); onSettle(to) }, ms)
  }, [bar, onSettle])

  /** Glides pages and lens to a page with one shared curve. */
  const settle = useCallback((to: number, speed = 0) => {
    const left = Math.abs(to - at.current)
    // A flick carries its speed into the glide.
    const ms = left < 0.002 ? 0 : Math.round(Math.max(200, Math.min(380, speed ? (left / speed) * 2.6 : 340)))
    at.current = home.current = to
    const el = track.current!
    el.style.transition = `transform ${ms}ms ${EASE}`
    el.style.transform = `translate3d(${-to * 100}%,0,0)`
    bar.current?.glide(to, ms, EASE)
    finish(to, ms)
  }, [bar, finish])

  /** Taps switch pages at once, like Apple's tab bar, while the lens springs over. */
  const jump = useCallback((to: number) => {
    at.current = home.current = to
    const el = track.current!
    el.style.transition = 'none'
    el.style.transform = `translate3d(${-to * 100}%,0,0)`
    bar.current?.spring(to)
    finish(to, 0)
  }, [bar, finish])

  const begin = useCallback(() => {
    clearTimeout(timer.current)
    bar.current?.moving(true)
  }, [bar])

  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button || !e.isPrimary) return
    swiped.current = false
    // Catches the pages where they are if they are still gliding.
    const el = track.current!
    if (el.getAnimations().length) {
      place(-new DOMMatrix(getComputedStyle(el).transform).m41 / el.offsetWidth)
      begin()
    }
    drag.current = {
      id: e.pointerId, x: e.clientX, y: e.clientY, from: at.current, on: false,
      row: !!(e.target as Element).closest('[data-swipe-row]'), trail: [],
    }
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    if (!d.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return
      // Left on a card deletes it, so only a swipe to the right turns the page there.
      if (d.row && dx < 0) { drag.current = null; return }
      d.on = swiped.current = true
      // Starts from here, so the threshold doesn't show up as a jump.
      d.x = e.clientX
      e.currentTarget.setPointerCapture(e.pointerId)
      begin()
      return
    }
    d.trail.push([e.timeStamp, e.clientX])
    if (d.trail.length > 6) d.trail.shift()
    let to = d.from - dx / track.current!.offsetWidth
    if (to < 0) to *= 0.3
    if (to > count - 1) to = count - 1 + (to - count + 1) * 0.3
    place(to)
  }
  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    // A touch that caught a glide but went nowhere lets it carry on.
    if (!d.on) { if (at.current !== home.current) settle(home.current); return }
    const recent = d.trail.filter(([t]) => e.timeStamp - t < 90)
    const [a, b] = [recent[0], recent.at(-1)]
    const speed = a && b && b[0] > a[0] ? (a[1] - b[1]) / (b[0] - a[0]) / track.current!.offsetWidth : 0
    let to = Math.round(at.current)
    if (Math.abs(speed) > 0.0006) to = speed > 0 ? Math.ceil(at.current) : Math.floor(at.current)
    to = Math.max(home.current - 1, 0, Math.min(home.current + 1, count - 1, to))
    settle(to, Math.abs(speed))
  }
  const click = (e: MouseEvent) => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); swiped.current = false } }

  return {
    track, jump, settle, begin, place,
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onClickCapture: click },
  }
}
