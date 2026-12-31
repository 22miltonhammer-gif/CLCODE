import { CalendarClock, Dumbbell, HeartPulse, ListChecks, NotebookPen, Utensils, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { metricValue, sumMacros, workoutSummary } from '../lib/parse'
import { relDay, type Day } from '../lib/time'
import { METRICS, type Entry, type Kind } from '../lib/types'

export const KIND: Record<Kind, { label: string; Icon: LucideIcon; color: string }> = {
  food: { label: 'Food', Icon: Utensils, color: 'text-emerald' },
  workout: { label: 'Workout', Icon: Dumbbell, color: 'text-amber' },
  event: { label: 'Event', Icon: CalendarClock, color: 'text-ice' },
  task: { label: 'Task', Icon: ListChecks, color: 'text-fg' },
  metric: { label: 'Body', Icon: HeartPulse, color: 'text-ice' },
  note: { label: 'Note', Icon: NotebookPen, color: 'text-mute' },
}

export function describe(e: Entry, today: Day): { title: string; detail: string } {
  switch (e.kind) {
    case 'food': {
      const t = sumMacros(e.items)
      return {
        title: e.items.map((i) => (i.qty && i.qty !== 'as entered' && i.qty !== '1×' ? `${i.qty.replace('×', '')} ${i.name.toLowerCase()}` : i.name)).join(', '),
        detail: `${t.kcal} kcal, ${Math.round(t.p)} g protein`,
      }
    }
    case 'workout': return { title: e.activity, detail: workoutSummary(e) || 'Completed' }
    case 'event': return { title: e.title, detail: `${relDay(e.day, today)}${e.time ? ` ${e.time}` : ', all day'}` }
    case 'task': return { title: e.title, detail: e.doneAt ? 'Completed' : `Priority ${e.pri}${e.hasDue ? `, due ${relDay(e.day, today)}` : ''}` }
    case 'metric': return { title: METRICS[e.metric].label, detail: metricValue(e.metric, e.value) }
    case 'note': return { title: e.title, detail: '' }
  }
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-line">
      <header className="flex min-h-9 items-center justify-between px-3 pt-1">
        <h2 className="text-[13px] font-semibold text-soft">{title}</h2>
        {aside && <div className="text-[13px] tabular-nums text-mute">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="px-3 pb-4 pt-1 text-[14px] text-mute">{children}</p>
)

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: readonly T[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map((o) => (
        <button key={o} aria-pressed={o === value} onClick={() => onChange(o)}
          className={`press h-11 min-w-14 border-b-2 px-3 text-[14px] font-semibold ${o === value ? 'border-ice text-fg' : 'border-transparent text-mute'}`}>
          {o}
        </button>
      ))}
    </div>
  )
}
