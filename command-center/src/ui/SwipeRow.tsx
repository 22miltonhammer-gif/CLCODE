import { useRef, type PointerEvent, type ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useWide } from '../lib/wide'

const TRIGGER = 96

/** Drag left to delete; with a mouse there is a button. Moves the DOM node directly so a drag never re-renders. */
export function SwipeRow({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const row = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; dx: number; on: boolean; armed: boolean } | null>(null)
  const moved = useRef(false)
  const wide = useWide()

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
      back.current!.style.color = armed ? '#fff' : '#ff8a80'
      back.current!.style.backgroundColor = armed ? '#c8281e' : '#3a1512'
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
    <div data-swipe-row className="group relative mb-2 overflow-hidden rounded-[16px]">
      <div ref={back} aria-hidden style={{ visibility: 'hidden', backgroundColor: '#3a1512', color: '#ff8a80' }}
        className="absolute inset-px flex rounded-[15px] items-center justify-end gap-1.5 pr-4 text-[14px] font-semibold">
        <Trash2 size={18} /> Delete
      </div>
      <div ref={row} className="card relative touch-pan-y overflow-hidden"
        onPointerDown={down} onPointerMove={move} onPointerUp={() => end(false)} onPointerCancel={() => end(true)}
        onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false } }}>
        {wide ? (
          <div className="flex">
            <div className="min-w-0 flex-1">{children}</div>
            <button aria-label="Delete" title="Delete" onPointerDown={(e) => e.stopPropagation()} onClick={onDelete}
              className="grid w-10 shrink-0 place-items-center text-mute opacity-0 transition-opacity hover:text-[#ff8a80] focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"><Trash2 size={17} /></button>
          </div>
        ) : children}
      </div>
    </div>
  )
}
