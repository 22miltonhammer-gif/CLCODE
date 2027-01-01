import { useCallback, useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type Ref } from 'react'
import { tick } from '../lib/haptics'

/** Solid glyphs, drawn on a 24 px grid. */
const GLYPHS: ReactNode[] = [
  <path key="t" fillRule="evenodd" d="M7 2.5h10A4.5 4.5 0 0 1 21.5 7v10a4.5 4.5 0 0 1-4.5 4.5H7A4.5 4.5 0 0 1 2.5 17V7A4.5 4.5 0 0 1 7 2.5Zm10.3 7.1a1.25 1.25 0 0 0-1.8-1.7l-5.1 5.3-1.9-1.9a1.25 1.25 0 0 0-1.8 1.8l2.8 2.8a1.25 1.25 0 0 0 1.8 0Z" />,
  <path key="n" d="M4.2 2.9a.8.8 0 0 1 1.6 0V8h1V2.9a.8.8 0 0 1 1.6 0V8h1V2.9a.8.8 0 0 1 1.6 0v6.3a3.6 3.6 0 0 1-2.3 3.4v7.7a1.4 1.4 0 0 1-2.8 0v-7.7a3.6 3.6 0 0 1-1.7-3.4ZM18.9 2.3c.5 0 .9.4.9.9v17.1a1.4 1.4 0 0 1-2.8 0v-5.8h-1.7c-.7 0-1.2-.5-1.2-1.2V9.2c0-3.9 2-6.9 4.8-6.9Z" />,
  <path key="a" fillRule="evenodd" d="M7.5 1.8c.7 0 1.2.5 1.2 1.2v.7h6.6V3a1.2 1.2 0 0 1 2.4 0v.8A4 4 0 0 1 21.5 7.8v9.7a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V7.8a4 4 0 0 1 3.8-4V3c0-.7.5-1.2 1.2-1.2ZM4.7 9.7v7.6c0 1.1.9 2 2 2h10.6a2 2 0 0 0 2-2V9.7ZM7 12h2.6v2.6H7Zm3.7 0h2.6v2.6h-2.6Zm3.7 0H17v2.6h-2.6Z" />,
  <path key="m" d="M4.9 12.5a1.9 1.9 0 0 1 1.9 1.9v5a1.9 1.9 0 0 1-3.8 0v-5a1.9 1.9 0 0 1 1.9-1.9ZM12 2.5a1.9 1.9 0 0 1 1.9 1.9v15a1.9 1.9 0 0 1-3.8 0v-15A1.9 1.9 0 0 1 12 2.5ZM19.1 7.5A1.9 1.9 0 0 1 21 9.4v10a1.9 1.9 0 0 1-3.8 0v-10a1.9 1.9 0 0 1 1.9-1.9Z" />,
  <path key="w" d="M6.6 4.8A1.6 1.6 0 0 1 8.2 6.4v4.2h7.6V6.4a1.6 1.6 0 0 1 3.2 0v.8a1.5 1.5 0 0 1 2.4 1.2v2.2h.3a1.4 1.4 0 0 1 0 2.8h-.3v2.2a1.5 1.5 0 0 1-2.4 1.2v.8a1.6 1.6 0 0 1-3.2 0v-4.2H8.2v4.2a1.6 1.6 0 0 1-3.2 0v-.8a1.5 1.5 0 0 1-2.4-1.2v-2.2h-.3a1.4 1.4 0 0 1 0-2.8h.3V8.4A1.5 1.5 0 0 1 5 7.2v-.8a1.6 1.6 0 0 1 1.6-1.6Z" />,
]
const PAD = 4

export type TabBarHandle = {
  /** Puts the lens at a fractional tab position. */
  place: (at: number) => void
  /** Moves the lens to a tab in step with the pages. */
  glide: (to: number, ms: number, ease: string) => void
  /** Springs the lens to a tapped tab. */
  spring: (to: number) => void
  /** While pages move, the glass swaps its live blur for a plain tint, which costs nothing to draw. */
  moving: (on: boolean) => void
}

/** The lens is moved outside React: a render that also wrote its position would fight the finger. */
export function TabBar({ labels, tab, onPick, onGrab, onDrag, onDrop, ref }: {
  labels: string[]; tab: number; ref: Ref<TabBarHandle>
  onPick: (i: number) => void
  /** Dragging the lens carries the pages along. */
  onGrab: () => void; onDrag: (at: number) => void; onDrop: (to: number) => void
}) {
  const lens = useRef<HTMLSpanElement | null>(null)
  const glass = useRef<HTMLSpanElement>(null)
  const pos = useRef(tab)
  const drag = useRef<{ x: number; left: number; width: number; from: number; on: boolean } | null>(null)
  const dragged = useRef(false)
  const last = labels.length - 1
  // Held here so a change of tab mid-swipe redraws this bar and nothing else.
  const [active, setActive] = useState(tab)

  const place = useCallback((at: number) => {
    const el = lens.current
    pos.current = at
    setActive(Math.max(0, Math.min(last, Math.round(at))))
    if (!el) return
    const pull = Math.abs(at - Math.round(at)) * 2
    el.style.transition = 'none'
    el.style.transform = `translate3d(${at * 100}%,0,0) scale(${1 + pull * 0.14},${1 - pull * 0.07})`
  }, [last])
  const send = useCallback((to: number, transition: string) => {
    const el = lens.current
    pos.current = to
    setActive(to)
    if (!el) return
    el.style.transition = transition
    el.style.transform = `translate3d(${to * 100}%,0,0) scale(1,1)`
  }, [])
  useImperativeHandle(ref, () => ({
    place,
    glide: (to, ms, ease) => send(to, `transform ${ms}ms ${ease}`),
    spring: (to) => send(to, ''),
    moving: (on) => glass.current?.toggleAttribute('data-moving', on),
  }), [place, send])
  // The bar is removed while the keyboard is up, so the lens is placed again whenever it mounts.
  const mount = useCallback((el: HTMLSpanElement | null) => { lens.current = el; if (el) place(pos.current) }, [place])

  const hold = (on: boolean) => lens.current?.toggleAttribute('data-held', on)
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button || !e.isPrimary) return
    const box = e.currentTarget.getBoundingClientRect()
    dragged.current = false
    drag.current = { x: e.clientX, left: box.left + PAD, width: (box.width - PAD * 2) / labels.length, from: pos.current, on: false }
    hold(true)
  }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) return
    const far = Math.abs(e.clientX - d.x)
    if (!d.on) {
      if (far < 6) return
      d.on = dragged.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      onGrab()
    }
    const under = (x: number) => (x - d.left) / d.width - 0.5
    // The lens closes in on the finger over the first stretch instead of jumping under it.
    const lag = (d.from - under(d.x)) * Math.max(0, 1 - far / 60)
    const at = Math.max(0, Math.min(last, under(e.clientX) + lag))
    if (Math.round(at) !== Math.round(pos.current)) tick()
    onDrag(at)
  }
  const end = () => {
    const d = drag.current
    drag.current = null
    hold(false)
    if (d?.on) onDrop(Math.round(pos.current))
  }

  return (
    <nav role="tablist" aria-label="Views" className="relative mx-3 mt-2 flex touch-none p-1"
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onClickCapture={(e) => { if (dragged.current) { e.stopPropagation(); dragged.current = false } }}>
      {/* The blur sits on its own empty layer, so changing a label never redraws it. */}
      <span ref={glass} aria-hidden className="glass absolute inset-0 rounded-full" />
      <span ref={mount} aria-hidden className="lens absolute inset-y-1 left-1" style={{ width: `calc((100% - 8px) / ${labels.length})` }}><i className="block h-full rounded-full" /></span>
      {labels.map((label, i) => (
        <button key={label} role="tab" aria-selected={i === active} onClick={() => { tick(); onPick(i) }}
          className={`relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold leading-[14px] ${i === active ? 'text-[#ff7a33]' : 'text-fg'}`}>
          <svg viewBox="0 0 24 24" width="25" height="25" fill="currentColor" aria-hidden>{GLYPHS[i]}</svg>{label}
        </button>
      ))}
    </nav>
  )
}
