import { useCallback, useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type Ref } from 'react'
import { tick } from '../lib/haptics'

/** Solid glyphs, drawn on a 24 px grid. */
const GLYPHS: ReactNode[] = [
  <path key="t" fillRule="evenodd" d="M7 2.5h10A4.5 4.5 0 0 1 21.5 7v10a4.5 4.5 0 0 1-4.5 4.5H7A4.5 4.5 0 0 1 2.5 17V7A4.5 4.5 0 0 1 7 2.5Zm10.3 7.1a1.25 1.25 0 0 0-1.8-1.7l-5.1 5.3-1.9-1.9a1.25 1.25 0 0 0-1.8 1.8l2.8 2.8a1.25 1.25 0 0 0 1.8 0Z" />,
  <path key="n" d="M4.2 2.9a.8.8 0 0 1 1.6 0V8h1V2.9a.8.8 0 0 1 1.6 0V8h1V2.9a.8.8 0 0 1 1.6 0v6.3a3.6 3.6 0 0 1-2.3 3.4v7.7a1.4 1.4 0 0 1-2.8 0v-7.7a3.6 3.6 0 0 1-1.7-3.4ZM18.9 2.3c.5 0 .9.4.9.9v17.1a1.4 1.4 0 0 1-2.8 0v-5.8h-1.7c-.7 0-1.2-.5-1.2-1.2V9.2c0-3.9 2-6.9 4.8-6.9Z" />,
  <path key="a" fillRule="evenodd" d="M7.5 1.8c.7 0 1.2.5 1.2 1.2v.7h6.6V3a1.2 1.2 0 0 1 2.4 0v.8A4 4 0 0 1 21.5 7.8v9.7a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V7.8a4 4 0 0 1 3.8-4V3c0-.7.5-1.2 1.2-1.2ZM4.7 9.7v7.6c0 1.1.9 2 2 2h10.6a2 2 0 0 0 2-2V9.7ZM7 12h2.6v2.6H7Zm3.7 0h2.6v2.6h-2.6Zm3.7 0H17v2.6h-2.6Z" />,
  <path key="m" d="M4.9 12.5a1.9 1.9 0 0 1 1.9 1.9v5a1.9 1.9 0 0 1-3.8 0v-5a1.9 1.9 0 0 1 1.9-1.9ZM12 2.5a1.9 1.9 0 0 1 1.9 1.9v15a1.9 1.9 0 0 1-3.8 0v-15A1.9 1.9 0 0 1 12 2.5ZM19.1 7.5A1.9 1.9 0 0 1 21 9.4v10a1.9 1.9 0 0 1-3.8 0v-10a1.9 1.9 0 0 1 1.9-1.9Z" />,
]
const PAD = 4
/** Where supported, CSS ties the lens to the page scroll itself, so no script runs to move it. */
const TIED = CSS.supports('(animation-timeline: --pages) and (timeline-scope: --pages)')

export type TabBarHandle = {
  /** Puts the lens at a fractional tab position, for following a swipe. */
  follow: (at: number) => void
  /** Hands the lens back to `transform` once a swipe has come to rest. */
  rest: (at: number) => void
  /** Springs the lens to a tab. */
  spring: (to: number) => void
}

/**
 * The lens is moved with transforms outside React: a render that also wrote its position
 * would fight the finger. Taps run as CSS transitions, so they stay smooth while a page paints.
 */
export function TabBar({ labels, tab, onPick, ref }: { labels: string[]; tab: number; onPick: (i: number) => void; ref: Ref<TabBarHandle> }) {
  const lens = useRef<HTMLSpanElement | null>(null)
  const pos = useRef(tab)
  const drag = useRef<{ x: number; left: number; width: number; on: boolean } | null>(null)
  const dragged = useRef(false)
  const last = labels.length - 1
  // Held here so a change of tab mid-swipe redraws this bar and nothing else.
  const [active, setActive] = useState(tab)

  const place = useCallback((at: number) => {
    const el = lens.current
    pos.current = at
    if (!el) return
    const pull = Math.abs(at - Math.round(at)) * 2
    el.style.transition = 'none'
    el.style.transform = `translate3d(${at * 100}%,0,0) scale(${1 + pull * 0.14},${1 - pull * 0.07})`
  }, [])
  const follow = useCallback((at: number) => {
    setActive(Math.max(0, Math.min(last, Math.round(at))))
    if (!TIED) return place(at)
    pos.current = at
    if (lens.current && !lens.current.dataset.tied) lens.current.dataset.tied = '1'
  }, [last, place])
  const rest = useCallback((at: number) => {
    place(at)
    setActive(at)
    if (lens.current) delete lens.current.dataset.tied
  }, [place])
  const spring = useCallback((to: number) => {
    const el = lens.current
    pos.current = to
    setActive(to)
    if (!el) return
    if (el.dataset.tied) { delete el.dataset.tied; void el.offsetWidth }
    el.style.transition = ''
    el.style.transform = `translate3d(${to * 100}%,0,0) scale(1,1)`
  }, [])
  useImperativeHandle(ref, () => ({ follow, rest, spring }), [follow, rest, spring])
  // The bar is removed while the keyboard is up, so the lens is placed again whenever it mounts.
  const mount = useCallback((el: HTMLSpanElement | null) => { lens.current = el; if (el) place(pos.current) }, [place])

  const hold = (on: boolean) => lens.current?.toggleAttribute('data-held', on)
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button) return
    const box = e.currentTarget.getBoundingClientRect()
    dragged.current = false
    drag.current = { x: e.clientX, left: box.left + PAD, width: (box.width - PAD * 2) / labels.length, on: false }
    hold(true)
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) return
    if (!d.on) {
      if (Math.abs(e.clientX - d.x) < 8) return
      d.on = dragged.current = true
      delete lens.current?.dataset.tied
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const at = Math.max(0, Math.min(last, (e.clientX - d.left) / d.width - 0.5))
    if (Math.round(at) !== Math.round(pos.current)) tick()
    place(at)
  }
  const end = (cancelled: boolean) => {
    const d = drag.current
    drag.current = null
    hold(false)
    if (!d?.on) return
    const to = cancelled ? tab : Math.round(pos.current)
    spring(to)
    if (to !== tab) onPick(to)
  }

  return (
    <nav role="tablist" aria-label="Views" className="relative mx-3 mt-2 flex touch-none p-1"
      onPointerDown={down} onPointerMove={move} onPointerUp={() => end(false)} onPointerCancel={() => end(true)}
      onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); dragged.current = false } }}>
      {/* The blur sits on its own empty layer, so changing a label never redraws it. */}
      <span aria-hidden className="glass absolute inset-0 rounded-full" />
      <span ref={mount} aria-hidden className="lens absolute inset-y-1 left-1 w-[calc((100%-8px)/4)]"><i className="block h-full rounded-full" /></span>
      {labels.map((label, i) => (
        <button key={label} role="tab" aria-selected={i === active} onClick={() => { tick(); onPick(i) }}
          className={`relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold leading-[14px] ${i === active ? 'text-[#ff7a33]' : 'text-fg'}`}>
          <svg viewBox="0 0 24 24" width="25" height="25" fill="currentColor" aria-hidden>{GLYPHS[i]}</svg>{label}
        </button>
      ))}
    </nav>
  )
}
