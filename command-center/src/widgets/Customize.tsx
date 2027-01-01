import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronDown, ChevronUp, GripVertical, Minus, Plus } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useMasonry } from '../lib/masonry'
import { uid, useStore } from '../lib/store'
import { useWide } from '../lib/wide'
import { MUSCLES } from '../training/types'
import { Button, Chips, Danger, field, pairs, Row, same, Screen, Stepper, Title, useDay, useNav, useTraining } from '../training/ui'
import { Empty } from '../ui/kit'
import type { ViewProps } from '../views/shared'
import { BLOCKS, canTone, def, GALLERY, insert, looksOf, LOOKS, periodLabel, periodsOf, sizesOf, STATS, tidy, TONES, type StatId, type Widget } from './model'
import { resetWidgets, saveWidgets, useWidgets, widgetsNow } from './layout'
import { valueOf } from './values'
import { span, WidgetView } from './WidgetView'

const nothing = () => {}
/** Real widgets with real numbers, but they don't react to taps. */
function useProps(): ViewProps {
  const { targets } = useStore()
  const { entries, today } = useDay()
  return { entries, targets, today, latest: null, onOpen: nothing, onDelete: nothing, onLog: nothing, onType: nothing, onTab: nothing }
}
const nameOf = (w: Pick<Widget, 'type' | 'stat' | 'title'>) => w.title || (w.type === 'stat' ? def(w.stat!).label : BLOCKS[w.type])
/** Long lists are cut short while arranging. */
const Still = ({ w, props }: { w: Widget; props: ViewProps }) => (
  <div inert className={`pointer-events-none h-full ${w.type === 'tasks' || w.type === 'log' ? 'max-h-[150px] overflow-hidden rounded-[16px]' : ''}`}><WidgetView w={w} props={props} /></div>
)

const reorder = (ids: string[], id: string, to: string) => {
  const from = ids.indexOf(id), at = ids.indexOf(to)
  return ids.toSpliced(from, 1).toSpliced(at, 0, id)
}

export function Customize() {
  const widgets = useWidgets()
  const wide = useWide()
  const nav = useNav()
  const props = useProps()
  const [removed, setRemoved] = useState<{ w: Widget; at: number }>()
  const grid = useRef<HTMLDivElement>(null)
  // While dragging only the CSS order changes. Moving the elements themselves would end the touch.
  const [order, setOrder] = useState<string[] | null>(null)
  const drag = useRef<{ id: string; el: HTMLElement; gx: number; gy: number; x: number; y: number; over: string | null; raf: number; order: string[] }>(undefined)
  const before = useRef(new Map<string, { x: number; y: number }>())

  const items = () => [...grid.current!.children] as HTMLElement[]
  /** Keeps the dragged widget under the finger, wherever the grid has put it. */
  const follow = () => {
    const d = drag.current!
    const g = grid.current!.getBoundingClientRect()
    d.el.style.transform = `translate(${d.x - g.left - d.gx - d.el.offsetLeft}px, ${d.y - g.top - d.gy - d.el.offsetTop}px) scale(1.03)`
  }
  const step = () => {
    const d = drag.current
    if (!d) return
    const page = grid.current!.closest<HTMLElement>('.overflow-y-auto')!
    const box = page.getBoundingClientRect()
    const edge = d.y < box.top + 70 ? -7 : d.y > box.bottom - 70 ? 7 : 0
    if (edge) page.scrollTop += edge
    const g = grid.current!.getBoundingClientRect()
    const x = d.x - g.left, y = d.y - g.top
    const hit = items().find((el) => el !== d.el && x > el.offsetLeft && x < el.offsetLeft + el.offsetWidth && y > el.offsetTop && y < el.offsetTop + el.offsetHeight)?.dataset.id ?? null
    // One move per widget entered, or two of different sizes would keep swapping under a still finger.
    if (hit !== d.over) {
      d.over = hit
      if (hit) {
        before.current = new Map(items().map((el) => [el.dataset.id!, { x: el.offsetLeft, y: el.offsetTop }]))
        d.order = reorder(d.order, d.id, hit)
        tick()
        setOrder(d.order)
      }
    }
    follow()
    d.raf = requestAnimationFrame(step)
  }
  useMasonry(grid, wide)
  useLayoutEffect(() => {
    if (!drag.current) return
    for (const el of items()) {
      const old = before.current.get(el.dataset.id!)
      const dx = (old?.x ?? 0) - el.offsetLeft, dy = (old?.y ?? 0) - el.offsetTop
      if (old && el !== drag.current.el && (dx || dy)) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
    before.current = new Map()
    follow()
  }, [order])
  useEffect(() => () => { if (drag.current) cancelAnimationFrame(drag.current.raf); drag.current = undefined }, [])

  const down = (e: PointerEvent<HTMLElement>, id: string) => {
    if (e.button || drag.current) return
    const el = e.currentTarget.closest<HTMLElement>('[data-id]')!
    const r = el.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id, el, gx: e.clientX - r.left, gy: e.clientY - r.top, x: e.clientX, y: e.clientY, over: null, raf: 0, order: widgets.map((w) => w.id) }
    Object.assign(el.style, { zIndex: '5', transition: 'none' })
    tick(12)
    drag.current.raf = requestAnimationFrame(step)
  }
  const move = (e: PointerEvent) => { if (drag.current) Object.assign(drag.current, { x: e.clientX, y: e.clientY }) }
  const up = () => {
    const d = drag.current
    if (!d) return
    cancelAnimationFrame(d.raf)
    drag.current = undefined
    Object.assign(d.el.style, { transition: 'transform 220ms cubic-bezier(.2,.8,.2,1)', transform: '' })
    setTimeout(() => { Object.assign(d.el.style, { zIndex: '', transition: '' }) }, 230)
    setOrder(null)
    saveWidgets(d.order.map((id) => widgets.find((w) => w.id === id)!))
  }

  const take = (w: Widget) => { tick(12); setRemoved({ w, at: widgets.indexOf(w) }); saveWidgets(widgets.filter((x) => x.id !== w.id)) }
  return (
    <Screen title="Customize Today" aside={<button aria-label="Add widget" onClick={() => { tick(); nav.push({ name: 'addWidget' }) }} className="press card grid size-11 place-items-center"><Plus size={20} /></button>}
      footer={removed ? (
        <div role="status" className="flex items-center justify-between gap-3"><span className="min-w-0 truncate">{nameOf(removed.w)} removed</span>
          <Button kind="plain" onClick={() => { saveWidgets(widgets.toSpliced(removed.at, 0, removed.w)); setRemoved(undefined) }}>Undo</Button></div>
      ) : <Button className="w-full" onClick={() => nav.push({ name: 'addWidget' })}><Plus size={20} /> Add widget</Button>}>
      <p className="pb-3 text-[14px] text-mute">Tap a widget to change it. Drag it by the dots to move it.</p>
      <div className="desk-box"><div ref={grid} className={`relative ${wide ? 'desk-grid' : 'grid grid-flow-row-dense grid-cols-2 gap-2.5'}`}>
        {widgets.map((w) => (
          <div key={w.id} data-id={w.id} className={`relative ${span(w)}`} style={{ order: order ? order.indexOf(w.id) : undefined }}>
            <Still w={w} props={props} />
            <button aria-label={`Change ${nameOf(w)}`} onClick={() => { tick(); setRemoved(undefined); nav.push({ name: 'widget', id: w.id }) }} className="absolute inset-0 rounded-[16px] bg-bg/25 active:bg-bg/50" />
            <button aria-label={`Remove ${nameOf(w)}`} onClick={() => take(w)} className="press absolute -left-2.5 -top-2.5 grid size-11 place-items-center">
              <span className="grid size-7 place-items-center rounded-full border border-fill bg-line shadow-[0_2px_8px_rgba(0,0,0,.5)]"><Minus size={16} strokeWidth={3} /></span>
            </button>
            <button aria-label={`Move ${nameOf(w)}`} onPointerDown={(e) => down(e, w.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              onKeyDown={(e) => { const i = widgets.indexOf(w), n = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (n >= 0 && n < widgets.length) { e.preventDefault(); saveWidgets(widgets.toSpliced(i, 1).toSpliced(n, 0, w)) } }}
              className="absolute right-0 top-0 grid size-11 touch-none place-items-center">
              <span className="grid size-8 place-items-center rounded-[10px] bg-line text-fg"><GripVertical size={18} /></span>
            </button>
          </div>
        ))}
      </div></div>
      {!widgets.length && <Empty>No widgets left. Add one, or go back to the standard page.</Empty>}
      <Danger solid className="mt-6 w-full" sure="Tap again to reset the page" onClick={() => { setRemoved(undefined); resetWidgets() }}>Back to the standard page</Danger>
    </Screen>
  )
}

export function AddWidget() {
  const widgets = useWidgets()
  const wide = useWide()
  const nav = useNav()
  const props = useProps()
  const add = (w: Omit<Widget, 'id'>) => {
    const made = tidy({ ...w, id: uid() })
    saveWidgets(insert(widgetsNow(), made))
    return made.id
  }
  const own = () => nav.replace({ name: 'widget', id: add({ type: 'stat', stat: 'kcal', look: 'ring', size: 'small' }) })
  return (
    <Screen title="Add widget">
      <button onClick={() => { tick(12); own() }} className="press flex min-h-[72px] w-full items-center gap-3 rounded-[16px] bg-hot px-4 py-3 text-left text-black">
        <Plus size={24} strokeWidth={2.75} className="shrink-0" /><span><b className="block text-[17px]">Make your own</b><span className="text-[14px]">Choose the number, look, colour and goal</span></span>
      </button>
      {GALLERY.map(({ title, list }) => (
        <section key={title} className="mt-6">
          <Title>{title}</Title>
          <div className={`grid grid-flow-row-dense gap-2.5 ${wide ? 'grid-cols-4' : 'grid-cols-2'}`}>
            {list.map((g, i) => {
              const w = tidy({ ...g, id: `${title}${i}` })
              // Blocks are the same wherever they stand, so one of each is enough.
              const there = w.type !== 'stat' && widgets.some((x) => x.type === w.type)
              return (
                <div key={w.id} className={`relative ${span(w)}`}>
                  <Still w={w} props={props} />
                  <button disabled={there} aria-label={there ? `${nameOf(w)}, already on the page` : `Add ${nameOf(w)}`} onClick={() => { tick(12); add(g); nav.pop() }} className="press absolute inset-0 rounded-[16px] disabled:bg-bg/60">
                    <span className={`absolute right-2 top-2 grid h-8 place-items-center rounded-full text-[13px] font-semibold ${there ? 'bg-line px-3' : 'w-8 bg-hot text-black outline-2 outline-bg'}`}>{there ? 'Added' : <Plus size={18} strokeWidth={3} />}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </Screen>
  )
}

const GROUPS = ['Food', 'Training', 'Body', 'Habits'] as const
export function WidgetPage({ id }: { id: string }) {
  const { habits, weightGoal, rest } = useStore()
  const widgets = useWidgets()
  const wide = useWide()
  const { t, find, targets } = useTraining()
  const { entries, today } = useDay()
  const nav = useNav()
  const props = useProps()
  const at = widgets.findIndex((w) => w.id === id)
  const w = widgets[at]
  const [group, setGroup] = useState<(typeof GROUPS)[number]>(w?.stat ? def(w.stat).group : 'Food')
  if (!w) return <Screen title="Widget"><Empty>This widget is no longer on the page.</Empty></Screen>
  const set = (x: Partial<Widget>) => saveWidgets(widgetsNow().map((y) => (y.id === id ? tidy({ ...y, ...x }) : y)))
  const s = w.stat
  const v = s && valueOf(w, { entries, targets, today, t, habits, weightGoal, rest })
  const shift = (n: number) => saveWidgets(widgets.toSpliced(at, 1).toSpliced(at + n, 0, w))
  const side = 'press flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-[14px] bg-line font-semibold disabled:opacity-35'
  return (
    <Screen title={nameOf(w)} footer={<div className="flex gap-2"><Danger solid className="flex-1" sure="Tap again" onClick={() => { nav.pop(); saveWidgets(widgets.filter((x) => x.id !== id)) }}>Remove</Danger><Button className="flex-1" onClick={nav.pop}>Done</Button></div>}>
      <div className={w.size === 'small' ? 'mx-auto w-[calc(50%-5px)]' : ''}><Still w={w} props={props} /></div>
      {s && <>
        <Title>Shows</Title>
        <Chips scroll name="Kind" options={same(GROUPS)} value={[group]} onChange={setGroup} />
        <div className="mt-1 border-t border-line pt-1">
          <Chips name="Shows" options={(Object.keys(STATS) as StatId[]).filter((k) => def(k).group === group).map((k) => [k, def(k).label] as const)} value={[s]}
            onChange={(stat) => stat !== s && set({ stat, title: undefined, goal: undefined })} />
        </div>
        {w.muscle && <><Title>Muscle</Title><Chips name="Muscle" options={pairs(MUSCLES)} value={[w.muscle]} onChange={(muscle) => set({ muscle })} /></>}
        {(s === 'habitStreak' || s === 'habitDays') && habits.length > 1 && <><Title>Habit</Title><Chips name="Habit" options={habits.map((h) => [h.id, h.name] as const)} value={[habits.some((h) => h.id === w.habit) ? w.habit! : habits[0].id]} onChange={(habit) => set({ habit })} /></>}
        {w.exercise && <><Title>Exercise</Title><Row title={find(w.exercise)?.name ?? 'Choose an exercise'} detail="Tap to choose another" onClick={() => nav.push({ name: 'library', title: 'Choose exercise', pick: (exercise) => set({ exercise }) })} /></>}
        {periodsOf(s).length > 0 && <><Title>Period</Title><Chips name="Period" options={periodsOf(s).map((p) => [p, periodLabel(s, p)] as const)} value={[w.period!]} onChange={(period) => set({ period, goal: def(s).sort === 'total' ? undefined : w.goal })} /></>}
        {looksOf(s).length > 1 && <><Title>Look</Title><Chips name="Look" options={looksOf(s).map((l) => [l, LOOKS[l]] as const)} value={[w.look!]} onChange={(look) => set({ look })} /></>}
      </>}
      {sizesOf(w).length > 1 && <><Title>Size</Title><Chips name="Size" options={wide ? [['small', 'One column'], ['wide', 'Two columns']] : [['small', 'Half width'], ['wide', 'Full width']]} value={[w.size]} onChange={(size) => set({ size })} /></>}
      {canTone(w) && <><Title>Colour</Title><Chips name="Colour" options={pairs(TONES)} value={[w.tone ?? 'dark']} onChange={(tone) => set({ tone })} /></>}
      {s && v && def(s).step && w.look !== 'number' && <>
        <Title aside={w.goal ? 'Only for this widget' : def(s).sort === 'daily' || (s === 'workouts' && w.period === 'week') ? 'From Settings' : 'Suggested'}>Goal</Title>
        <div className="card p-3"><Stepper label="Goal" value={v.goal!} min={def(s).step} max={99999} step={def(s).step} unit={def(s).unit} onChange={(goal) => goal !== v.goal && set({ goal })} /></div>
        {w.goal && <button onClick={() => { tick(); set({ goal: undefined }) }} className="press min-h-11 w-full text-[14px] font-semibold text-hot-text">Use the normal goal</button>}
      </>}
      {s && <><Title aside="Optional">Name</Title>
        <input key={s} className={field} defaultValue={w.title} placeholder={def(s).label} maxLength={24} aria-label="Name" enterKeyHint="done" autoComplete="off"
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} onBlur={(e) => { if (e.target.value.trim() !== (w.title ?? '')) set({ title: e.target.value }) }} /></>}
      <Title aside={`${at + 1} of ${widgets.length}`}>Place on the page</Title>
      <div className="flex gap-2">
        <button className={side} disabled={!at} onClick={() => { tick(); shift(-1) }}><ChevronUp size={19} /> Earlier</button>
        <button className={side} disabled={at === widgets.length - 1} onClick={() => { tick(); shift(1) }}><ChevronDown size={19} /> Later</button>
      </div>
      {(w.type === 'log' || w.type === 'tasks') && <p className="pt-3 text-[13px] text-mute">Shown in full on the Today page.</p>}
    </Screen>
  )
}
