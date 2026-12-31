import { useRef, type PointerEvent, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { tick } from '../lib/haptics'

const TRIGGER = 96

/** Drag left to delete. Moves the DOM node directly so a drag never re-renders. */
export function SwipeRow({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const row = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; dx: number; on: boolean; armed: boolean } | null>(null)
  const moved = useRef(false)

  const place = (dx: number, ms: number) => {
    const el = row.current!
    el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.8,.2,1)` : 'none'
    el.style.transform = dx ? `translateX(${dx}px)` : ''
  }
  const down = (e: PointerEvent) => {
    if (e.button) return
    moved.current = false
    drag.current = { x: e.clientX, dx: 0, on: false, armed: false }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = Math.min(0, e.clientX - d.x)
    if (!d.on) {
      if (dx > -8) return
      d.on = moved.current = true
      row.current!.setPointerCapture(e.pointerId)
      back.current!.style.visibility = 'visible'
    }
    d.dx = dx
    const armed = dx < -TRIGGER
    if (armed !== d.armed) {
      d.armed = armed
      tick()
      back.current!.style.color = armed ? '#fff' : '#ff5a4f'
      back.current!.style.backgroundColor = armed ? '#c22a20' : '#1d0b0a'
    }
    place(dx, 0)
  }
  const end = (cancelled: boolean) => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    if (d.armed && !cancelled) {
      place(-row.current!.offsetWidth, 160)
      setTimeout(onDelete, 150)
    } else {
      place(0, 220)
      setTimeout(() => { if (back.current && !drag.current) back.current.style.visibility = 'hidden' }, 220)
    }
  }
  return (
    <div className="relative overflow-hidden border-t border-line">
      <div ref={back} aria-hidden style={{ visibility: 'hidden', backgroundColor: '#1d0b0a', color: '#ff5a4f' }}
        className="absolute inset-0 flex items-center justify-end gap-1.5 pr-4 text-[14px] font-semibold">
        <Trash2 size={18} /> Delete
      </div>
      <div ref={row} className="relative touch-pan-y bg-black"
        onPointerDown={down} onPointerMove={move} onPointerUp={() => end(false)} onPointerCancel={() => end(true)}
        onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false } }}>
        {children}
      </div>
    </div>
  )
}
