import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { enter } from '../ui/motion'
import { ChevronLeft, Minus, Plus, X } from 'lucide-react'
import { tick } from '../lib/haptics'
import { useStore } from '../lib/store'
import type { Draft, Entry } from '../lib/types'
import { useWide } from '../lib/wide'
import { LIBRARY } from './library'
import { finder } from './data'
import { EQUIPMENT, MUSCLES, type Equipment, type Exercise, type Item, type Muscle, type Workout } from './types'
import { minutesOf, type Find } from './workouts'
import { topMuscles } from './stats'

export type Route =
  | { name: 'setup' } | { name: 'player' } | { name: 'quick'; exercise?: string } | { name: 'history' } | { name: 'body' } | { name: 'progress' } | { name: 'plan' }
  | { name: 'library'; title?: string; near?: string; pick?: (id: string) => void }
  | { name: 'exercise'; id: string } | { name: 'newExercise'; id?: string; done?: (id: string) => void }
  | { name: 'workouts' } | { name: 'workout'; workout: Workout; from?: 'plan' } | { name: 'editWorkout'; workout: Workout }
  | { name: 'session'; id: string } | { name: 'summary'; id: string } | { name: 'muscle'; muscle: Muscle }
  | { name: 'customize' } | { name: 'addWidget' } | { name: 'widget'; id: string }
  | { name: 'habit'; id: string } | { name: 'editHabit'; id?: string } | { name: 'weightGoal' }
  | { name: 'meals'; day: string } | { name: 'meal'; id: string } | { name: 'search' } | { name: 'review'; week?: string } | { name: 'focus'; topic?: string } | { name: 'mood' }
  | { name: 'newEvent'; day: string; time?: string; end?: string } | { name: 'keys' } | { name: 'account'; reset?: 'reset' | 'expired' }
export type Nav = { push: (r: Route) => void; pop: () => void; replace: (r: Route) => void; home: () => void }
export const NavContext = createContext<Nav>(null!)
export const useNav = () => useContext(NavContext)

/** How many pages lie under this one. */
export const Level = createContext(0)

/** Everything logged, sessions included, the day it is, and what can be done with an entry. */
export const DayContext = createContext<{
  entries: Entry[]; today: string
  log: (d: Draft) => void; open: (e: Entry) => void
  /** Shows a message with an Undo button. */
  say: (text: string, undo: () => void) => void
}>(null!)
export const useDay = () => useContext(DayContext)

export function useTraining() {
  const { training: t, targets } = useStore()
  return { t, targets, find: finder(t.exercises), all: [...LIBRARY, ...t.exercises] }
}

/* ---------- layout ---------- */

/** A full page over the tabs. */
export function Screen({ title, children, footer, aside, onBack }: { title: string; children: ReactNode; footer?: ReactNode; aside?: ReactNode; onBack?: () => void }) {
  const nav = useNav()
  const { error } = useStore()
  const Icon = useWide() && !useContext(Level) ? X : ChevronLeft
  const page = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => enter(list.current!), [])
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    // A field that wants the focus keeps it.
    if (!page.current!.contains(before)) page.current!.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])
  return (
    <div ref={page} role="dialog" aria-modal aria-label={title} tabIndex={-1}
      className="absolute inset-0 flex flex-col bg-bg pt-[env(safe-area-inset-top)] outline-none"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); (onBack ?? nav.pop)() } }}>
      <header className="flex h-14 shrink-0 items-center gap-1 pl-1.5 pr-3">
        <button onClick={() => { tick(); (onBack ?? nav.pop)() }} aria-label="Back" className="press grid size-11 shrink-0 place-items-center"><Icon size={Icon === X ? 22 : 26} /></button>
        <h2 className="min-w-0 flex-1 truncate text-[22px] font-bold leading-7 tracking-tight">{title}</h2>
        {aside}
      </header>
      {error && <p role="alert" className="mx-4 mb-2 shrink-0 rounded-[16px] bg-hot px-4 py-3 text-[14px] font-semibold text-black">{error}</p>}
      <div ref={list} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 [scrollbar-width:none] ${footer ? 'pb-4' : 'pb-[max(24px,env(safe-area-inset-bottom))]'}`}>{children}</div>
      {footer && <div className="shrink-0 border-t border-line bg-bg px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </div>
  )
}

export const Title = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="mb-2 mt-6 flex items-baseline justify-between gap-3 first:mt-1">
    <h3 className="text-[17px] font-bold leading-6">{children}</h3>
    {aside && <span className="text-[13px] text-mute">{aside}</span>}
  </div>
)

export function Button({ children, onClick, kind = 'main', disabled, className = '' }: {
  children: ReactNode; onClick: () => void; kind?: 'main' | 'plain' | 'danger'; disabled?: boolean; className?: string
}) {
  const look = { main: 'bg-hot text-black font-bold disabled:bg-line disabled:text-mute', plain: 'bg-line font-semibold disabled:text-mute', danger: 'bg-line font-semibold text-[#ff8a80]' }[kind]
  return (
    <button disabled={disabled} onClick={() => { tick(12); onClick() }}
      className={`press flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-4 py-2 text-[16px] ${look} ${className}`}>{children}</button>
  )
}

/** Asks for a second tap before doing something that can't be undone. */
export function Danger({ children, sure, onClick, solid, className = '' }: { children: ReactNode; sure: string; solid?: boolean; onClick: () => void; className?: string }) {
  const [asked, setAsked] = useState(false)
  return (
    <button onClick={() => { tick(12); if (asked) onClick(); else setAsked(true) }} onBlur={() => setAsked(false)}
      className={`press min-h-12 rounded-[14px] px-4 py-2 font-semibold ${asked ? 'bg-danger text-white' : `text-[#ff8a80] ${solid ? 'bg-line' : ''}`} ${className}`}>{asked ? sure : children}</button>
  )
}

export function Chip({ on, children, onClick, label }: { on: boolean; children: ReactNode; onClick: () => void; label?: string }) {
  return (
    <button aria-pressed={on} aria-label={label} onClick={() => { tick(); onClick() }} className="press flex min-h-11 min-w-11 shrink-0 items-center justify-center">
      <span className={`whitespace-nowrap rounded-full border px-3.5 py-2 text-[14px] font-semibold leading-[18px] ${on ? 'border-hot bg-hot text-black' : 'border-line bg-card text-soft'}`}>{children}</span>
    </button>
  )
}
export function Chips<T extends string>({ options, value, onChange, name, scroll }: {
  options: readonly (readonly [T, string])[]; value: readonly T[]; onChange: (v: T) => void; name: string; scroll?: boolean
}) {
  return (
    <div role="group" aria-label={name} className={scroll ? 'strip -mx-4 flex gap-2 px-4' : 'flex flex-wrap gap-x-2'}>
      {options.map(([v, l]) => <Chip key={v} on={value.includes(v)} onClick={() => onChange(v)}>{l}</Chip>)}
    </div>
  )
}
export const pairs = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][]
export const same = <T extends string>(list: readonly T[]) => list.map((x) => [x, x] as const)
export const toggle = <T,>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

/** A number with minus and plus. The number itself can be typed over. */
export function Stepper({ label, value, onChange, step = 1, min = 0, max = 999, unit, big }: {
  label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; big?: boolean
}) {
  const set = (v: number) => onChange(Math.round(Math.max(min, Math.min(max, v)) * 100) / 100)
  const side = `press grid shrink-0 place-items-center rounded-[14px] bg-line disabled:opacity-35 ${big ? 'size-16' : 'size-11'}`
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <button className={side} disabled={value <= min} aria-label={`Less ${label.toLowerCase()}`} onClick={() => { tick(); set(value - step) }}><Minus size={big ? 26 : 19} strokeWidth={2.5} /></button>
      <label className="min-w-0 flex-1 text-center">
        <input key={value} defaultValue={value} inputMode="decimal" enterKeyHint="done" aria-label={label}
          onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); if (Number.isFinite(v)) { set(v); e.target.value = String(Math.max(min, Math.min(max, v))) } else e.target.value = String(value) }}
          className={`display w-full bg-transparent text-center outline-none focus:text-hot-text ${big ? 'h-14 text-[56px] leading-[56px]' : 'h-8 text-[26px]'}`} />
        <span className="block text-[13px] leading-4 text-mute">{unit ?? label}</span>
      </label>
      <button className={side} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`} onClick={() => { tick(); set(value + step) }}><Plus size={big ? 26 : 19} strokeWidth={2.5} /></button>
    </div>
  )
}

export const field = 'h-12 w-full rounded-[14px] border border-line bg-card px-4 text-[17px] outline-none placeholder:text-mute focus:border-hot'

/* ---------- words ---------- */

export const equipmentLabel = (list: readonly Equipment[]) => (list.length ? list.map((q) => EQUIPMENT[q]).join(', ') : 'No equipment')
export const gearOf = (items: Item[], find: Find) => [...new Set(items.flatMap((i) => find(i.ex)?.equipment ?? []))]
export const muscleList = (list: readonly Muscle[]) => list.map((m) => MUSCLES[m]).join(', ')
export const aboutWorkout = (w: Workout, find: Find) => `${minutesOf(w.items, find)} min, ${w.tier.toLowerCase()}, ${equipmentLabel(gearOf(w.items, find)).toLowerCase()}`
export const workoutMuscles = (w: Workout, find: Find) => (w.focus === 'Mobility' ? 'Stretching' : muscleList(topMuscles(w.items, find)))
export const goalLabel = (e: Exercise, i: Item) => `${i.sets} × ${i.target}${e.unit === 'seconds' ? ' s' : ''}${e.sided ? ' each side' : ''}${i.weight ? `, ${i.weight} kg` : ''}`

export function Row({ title, detail, right, onClick }: { title: ReactNode; detail?: ReactNode; right?: ReactNode; onClick: () => void }) {
  return (
    <div className="card mb-2 flex items-stretch overflow-hidden">
      <button onClick={() => { tick(); onClick() }} className="press-row min-h-[62px] min-w-0 flex-1 px-4 py-2.5 text-left">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="mt-0.5 block text-[13px] leading-[18px] text-mute">{detail}</span>}
      </button>
      {right}
    </div>
  )
}
