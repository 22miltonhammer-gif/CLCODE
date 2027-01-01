import { Check, Droplet, Minus, Plus } from 'lucide-react'
import { Card } from '../ui/kit'
import { tick } from '../lib/haptics'
import { habitsToday } from '../lib/habits'
import { dayPercent, goals, logsToday, statsFor } from '../lib/stats'
import { useStore } from '../lib/store'
import { diffDays, weekday, YEAR, zoned } from '../lib/time'
import type { Metric } from '../lib/types'
import { useCountTo } from '../ui/hooks'
import type { ViewProps } from './shared'

const FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const GLASS = 250

function Step({ label, plus, disabled, onClick }: { label: string; plus?: boolean; disabled?: boolean; onClick: () => void }) {
  const Icon = plus ? Plus : Minus
  return (
    <button aria-label={label} disabled={disabled} onClick={() => { tick(); onClick() }}
      className={`press grid size-11 place-items-center rounded-full disabled:opacity-35 ${plus ? 'bg-hot text-white' : 'border border-fill text-soft'}`}>
      <Icon size={20} strokeWidth={2.75} />
    </button>
  )
}

const Big = ({ value, unit }: { value: string; unit: string }) => (
  <p className="mt-1 whitespace-nowrap text-[13px] text-mute">
    <span className="display mr-1 text-[40px] leading-10 text-fg">{value}</span>{unit}
  </p>
)

export function DailyGoals({ entries, targets, today }: ViewProps) {
  const { habits } = useStore()
  const list = goals(entries, today, targets, habitsToday(habits, entries, today))
  const done = list.filter((g) => g.done).length
  const percent = useCountTo(dayPercent(list, logsToday(entries, today)))
  const name = FULL[weekday(today)]
  const index = diffDays(today, `${YEAR}-01-01`)
  return (
    <section className="card p-4" aria-label="Daily goals">
      <div className="flex items-start justify-between">
        <h2 className="display whitespace-nowrap text-[42px] uppercase leading-[39px]">
          {done === list.length ? <>{name}<br />is won</> : <>Make {name}<br />count</>}
        </h2>
        <div className="display text-[42px] leading-[39px] text-hot">{percent}%</div>
      </div>
      <p className="-mt-6 text-right text-[13px] text-mute">{done} of {list.length} daily goals</p>
      <ul className="mt-4 grid auto-cols-fr grid-flow-col gap-1.5">
        {list.map((g) => (
          <li key={g.label}>
            <div className="h-1.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-label={g.label} aria-valuenow={Math.round(g.share * 100)}>
              <div className="ember h-full origin-left rounded-full transition-[width] duration-700 ease-out" style={{ width: `${g.share * 100}%` }} />
            </div>
            <div className={`mt-1.5 flex items-center gap-0.5 ${list.length > 4 ? 'text-[11px] tracking-tight' : 'text-[12px]'} leading-4 ${g.done ? 'font-semibold' : 'text-mute'}`}>
              {g.label}{g.done && <Check size={11} strokeWidth={3.5} className="text-hot-text" aria-label="done" />}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-3 border-t border-line pt-3 text-[13px] text-mute">
        <span>{index < 0 ? `${YEAR} starts in ${-index} ${index === -1 ? 'day' : 'days'}` : `Day ${Math.min(365, index + 1)}`}</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div className="ember h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, ((index + 1) / 365) * 100))}%` }} />
        </div>
        {index >= 0 && <span>{Math.max(0, 364 - index)} left</span>}
      </div>
    </section>
  )
}

export function Water({ entries, targets, today, onLog, onDelete, onType }: ViewProps) {
  const ml = statsFor(entries, today).water
  const share = Math.min(1, ml / targets.water)
  const glasses = Math.ceil(targets.water / GLASS)
  const last = entries.filter((e): e is Metric => e.kind === 'metric' && e.metric === 'water' && e.day === today)
    .reduce<Metric | null>((a, b) => (a && a.created > b.created ? a : b), null)
  const add = () => onLog({ kind: 'metric', metric: 'water', value: GLASS, text: `water ${GLASS}ml`, day: today, time: zoned(Date.now()).time })
  return (
    <Card title="Water" Icon={Droplet} aside={`${targets.water / 1000} l goal`}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <button onClick={() => onType('water ')} aria-label={`Water ${ml} millilitres. Type an amount`} className="block min-h-11 text-left">
            <Big value={String(Math.round(ml / 10) / 100)} unit={share >= 1 ? 'litres, goal reached' : `litres, ${Math.ceil((targets.water - ml) / GLASS)} glasses left`} />
          </button>
          {glasses <= 16 && (
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {Array.from({ length: glasses }, (_, i) => (
                <i key={i} className={`size-2.5 rounded-full transition-colors duration-300 ${ml >= Math.min(targets.water, (i + 1) * GLASS) ? 'bg-hot' : 'bg-fill'}`} />
              ))}
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <Step label="Remove the last water entry" disabled={!last} onClick={() => last && onDelete(last)} />
            <Step label={`Add ${GLASS} millilitres`} plus onClick={add} />
          </div>
        </div>
        <svg viewBox="0 0 48 88" width="64" height="117" fill="none" className="mr-3 shrink-0" aria-hidden>
          <defs><clipPath id="glass"><path d="M5 5H43L38 81Q37.7 84 35 84H13Q10.3 84 10 81Z" /></clipPath></defs>
          <g clipPath="url(#glass)">
            <rect width="48" height="88" fill="#262628" />
            <rect width="48" height="88" fill="#ff5500" style={{ transform: `translateY(${86 - share * 76}px)`, transition: 'transform 500ms cubic-bezier(.2,.8,.2,1)' }} />
          </g>
          <path d="M3 3H45L40 81Q39.6 86 35 86H13Q8.4 86 8 81Z" stroke="#d1d1d6" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </div>
    </Card>
  )
}
