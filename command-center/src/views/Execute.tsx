import { memo, useRef, type PointerEvent } from 'react'
import { LayoutGrid, NotebookText, Search, Timer } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useMasonry } from '../lib/masonry'
import { useWide } from '../lib/wide'
import { Button, useNav } from '../training/ui'
import { Empty } from '../ui/kit'
import { useWidgets } from '../widgets/layout'
import { span, WidgetView } from '../widgets/WidgetView'
import type { ViewProps } from './shared'

/** Lifting the finger after a hold also counts as a tap, on whatever has opened under it. This drops that tap. */
function dropNextTap() {
  const drop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  const lifted = () => setTimeout(() => {
    removeEventListener('click', drop, true)
    removeEventListener('pointerup', lifted, true)
    removeEventListener('pointercancel', lifted, true)
  }, 350)
  addEventListener('click', drop, true)
  addEventListener('pointerup', lifted, true)
  addEventListener('pointercancel', lifted, true)
}

/** The Today page: the widgets, in the order and size they were given. */
export const Execute = memo(function Execute(props: ViewProps) {
  const widgets = useWidgets()
  const wide = useWide()
  const grid = useRef<HTMLDivElement>(null)
  useMasonry(grid, wide)
  const nav = useNav()
  // Holding a widget opens the editor, like on the home screen.
  const hold = useRef<{ x: number; y: number; timer: number }>(undefined)
  const stop = () => clearTimeout(hold.current?.timer)
  const down = (e: PointerEvent) => {
    stop()
    if (!e.isPrimary || (wide && e.pointerType === 'mouse') || (e.target as Element).closest('[data-swipe-row]')) return
    hold.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { tick(20); dropNextTap(); nav.push({ name: 'customize' }) }, 550) }
  }
  const move = (e: PointerEvent) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) stop() }
  const page = (
    <>
      <div ref={grid} className={wide ? 'desk-grid' : 'grid grid-flow-row-dense grid-cols-2 gap-2.5'} onPointerDown={down} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}>
        {widgets.map((w) => <div key={w.id} className={span(w)}><WidgetView w={w} props={props} /></div>)}
      </div>
      {!widgets.length && <Empty>This page is empty. Add the widgets you want to see every day.</Empty>}
      {/* On a computer these are in the sidebar and at the top of the page. */}
      {!wide && <>
        <section aria-label="More" className="mt-6 grid grid-cols-3 gap-2.5">
          {([['Focus timer', Timer, 'focus'], ['Week review', NotebookText, 'review'], ['Search', Search, 'search']] as const).map(([label, Icon, name]) => (
            <button key={name} onClick={() => { tick(); nav.push({ name }) }} className="press card flex h-[76px] flex-col items-center justify-center gap-1.5 text-[13px] font-semibold"><Icon size={21} className="text-hot-text" aria-hidden />{label}</button>
          ))}
        </section>
        <Button kind="plain" className="mt-2.5 w-full" onClick={() => nav.push({ name: 'customize' })}><LayoutGrid size={18} /> Customize Today</Button>
      </>}
    </>
  )
  return wide ? <div className="desk-box">{page}</div> : page
})
