import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { enter } from './motion'

/** Bottom sheet. Drag the header down, tap outside or press Escape to close. */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const start = useRef<{ y: number; t: number } | null>(null)

  const move = (y: string, ms: number) => {
    panel.current!.style.transition = ms ? `transform ${ms}ms cubic-bezier(.32,.72,0,1)` : 'none'
    panel.current!.style.transform = `translateY(${y})`
  }
  const close = () => {
    if (closing.current) return
    closing.current = true
    move('100%', 300)
    shade.current!.style.opacity = '0'
    setTimeout(onClose, 280)
  }
  const closeRef = useRef(close)
  closeRef.current = close

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current!.focus({ preventScroll: true })
    panel.current!.getBoundingClientRect() // commit the off-screen position before sliding in
    move('0', 460)
    enter(list.current!)
    shade.current!.style.opacity = '1'
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }) }
  }, [])

  const down = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    start.current = { y: e.clientY, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const drag = (e: PointerEvent) => {
    if (start.current) move(`${Math.max(0, e.clientY - start.current.y)}px`, 0)
  }
  const up = (e: PointerEvent) => {
    const s = start.current
    if (!s) return
    start.current = null
    const dy = e.clientY - s.y
    if (dy > 120 || (dy > 30 && dy / (e.timeStamp - s.t) > 0.5)) close()
    else move('0', 220)
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end">
      <div ref={shade} onClick={close} className="absolute inset-0 bg-bg/80 opacity-0 transition-opacity duration-300" />
      <div ref={panel} role="dialog" aria-modal aria-label={title} tabIndex={-1} style={{ transform: 'translateY(100%)' }}
        className="sheet relative flex max-h-[88%] flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-card outline-none">
        <header onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}
          className="relative flex h-16 shrink-0 touch-none items-center justify-between pl-5 pr-3 pt-2">
          <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-9 -translate-x-1/2 rounded-full bg-fill" />
          <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
          <button onClick={close} aria-label="Close" className="press grid size-11 place-items-center rounded-full bg-line text-soft"><X size={20} /></button>
        </header>
        <div ref={list} className={`min-h-0 overflow-y-auto overscroll-contain ${footer ? '' : 'pb-[max(16px,env(safe-area-inset-bottom))]'}`}>{children}</div>
        {footer}
      </div>
    </div>
  )
}
