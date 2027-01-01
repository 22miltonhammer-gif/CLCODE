import { CalendarClock, CircleCheck, Dumbbell, HeartPulse, ListChecks, NotebookPen, Utensils, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { focusTopic, metricValue, sumMacros, workoutSummary } from '../lib/parse'
import { ruleInline } from '../lib/repeat'
import { relDay, type Day } from '../lib/time'
import { useWide } from '../lib/wide'
import { METRICS, type Entry, type Kind } from '../lib/types'

export const KIND: Record<Kind, { label: string; Icon: LucideIcon }> = {
  food: { label: 'Food', Icon: Utensils },
  workout: { label: 'Workout', Icon: Dumbbell },
  event: { label: 'Event', Icon: CalendarClock },
  task: { label: 'Task', Icon: ListChecks },
  metric: { label: 'Body', Icon: HeartPulse },
  note: { label: 'Note', Icon: NotebookPen },
  habit: { label: 'Habit', Icon: CircleCheck },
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
    case 'event': return { title: e.title, detail: `${relDay(e.day, today)}${e.time ? ` ${e.time}` : ', all day'}${e.repeat ? `, ${ruleInline(e.repeat)}` : ''}` }
    case 'task': return { title: e.title, detail: e.doneAt ? 'Completed' : `Priority ${e.pri}${e.hasDue ? `, due ${relDay(e.day, today)}` : ''}${e.repeat ? `, ${ruleInline(e.repeat)}` : ''}` }
    case 'metric': return { title: (e.metric === 'focus' && focusTopic(e.text)) || METRICS[e.metric].label, detail: metricValue(e.metric, e.value) }
    case 'note': return { title: e.title, detail: '' }
    case 'habit': return { title: e.title, detail: 'Habit done' }
  }
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <header className="mb-2.5 flex items-baseline justify-between">
        <h2 className="text-[20px] font-bold leading-6 tracking-tight">{title}</h2>
        {aside && <div className="text-[13px] text-mute">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export function Card({ title, Icon, aside, className = '', children }: {
  title: string; Icon?: LucideIcon; aside?: ReactNode; className?: string; children: ReactNode
}) {
  return (
    <section className={`card min-w-0 p-3 ${className}`}>
      <header className="flex items-center gap-1.5 text-[13px] leading-4">
        {Icon && <Icon size={14} strokeWidth={2.25} className="shrink-0 text-hot-text" aria-hidden />}
        <h3 className="truncate font-semibold">{title}</h3>
        {aside && <span className="ml-auto shrink-0 text-mute">{aside}</span>}
      </header>
      {children}
    </section>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="card px-4 py-4 text-[14px] text-mute">{children}</p>
)

export function Ring({ share, size, width, children }: { share: number; size: number; width: number; children?: ReactNode }) {
  const r = (size - width) / 2
  const len = 2 * Math.PI * r
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} fill="none" strokeWidth={width} className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="ember" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffb27a" /><stop offset=".45" stopColor="#ff5500" /></linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--ring-track, #3a2418)" />
        {share > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--ring, url(#ember))" strokeLinecap="round" strokeDasharray={len}
            strokeDashoffset={len * (1 - Math.min(1, share))} className="transition-[stroke-dashoffset] duration-500" />
        )}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: readonly T[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="group" aria-label={label} className="card flex p-[3px]">
      {options.map((o) => (
        <button key={o} aria-pressed={o === value} onClick={() => onChange(o)}
          className={`press h-11 min-w-16 rounded-[12px] px-3 text-[15px] font-semibold ${o === value ? 'bg-hot text-black' : 'text-mute'}`}>
          {o}
        </button>
      ))}
    </div>
  )
}

export const iconButton = 'press card grid size-11 shrink-0 place-items-center text-soft disabled:text-fill'

/** Groups parts of a page into columns on a computer. On a phone it leaves no trace, and they stand in one list. */
export const Col = ({ className = '', children }: { className?: string; children: ReactNode }) => (useWide() ? <div className={className}>{children}</div> : <>{children}</>)
export const COLUMNS = 'grid grid-cols-2 items-start gap-x-7'
