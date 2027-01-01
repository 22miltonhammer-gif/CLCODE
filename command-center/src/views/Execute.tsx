import { memo, useRef, type PointerEvent } from 'react'
import { LayoutGrid } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useStore } from '../lib/store'
import { Button, useNav } from '../training/ui'
import { Empty } from '../ui/kit'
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
  const { widgets } = useStore()
  const nav = useNav()
  // Holding a widget opens the editor, like on the home screen.
  const hold = useRef<{ x: number; y: number; timer: number }>(undefined)
  const stop = () => clearTimeout(hold.current?.timer)
  const down = (e: PointerEvent) => {
    stop()
    if (!e.isPrimary || (e.target as Element).closest('[data-swipe-row]')) return
    hold.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { tick(20); dropNextTap(); nav.push({ name: 'customize' }) }, 550) }
  }
  const move = (e: PointerEvent) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) stop() }
  return (
    <>
      <div className="grid grid-flow-row-dense grid-cols-2 gap-2.5" onPointerDown={down} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}>
        {widgets.map((w) => <div key={w.id} className={span(w)}><WidgetView w={w} props={props} /></div>)}
      </div>
      {!widgets.length && <Empty>This page is empty. Add the widgets you want to see every day.</Empty>}
      <Button kind="plain" className="mt-6 w-full" onClick={() => nav.push({ name: 'customize' })}><LayoutGrid size={18} /> Customize Today</Button>
    </>
  )
})
