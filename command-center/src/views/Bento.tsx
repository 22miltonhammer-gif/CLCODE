import { Beef, Check, Droplet, Dumbbell, Minus, Plus } from 'lucide-react'
import { Card, Ring } from '../ui/kit'
import { tick } from '../lib/haptics'
import { dayPercent, goals, logsToday, statsFor, weeks } from '../lib/stats'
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

function DailyGoals({ entries, targets, today }: ViewProps) {
  const list = goals(entries, today, targets)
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
      <ul className="mt-4 grid grid-cols-4 gap-1.5">
        {list.map((g) => (
          <li key={g.label}>
            <div className="h-1.5 overflow-hidden rounded-full bg-fill" role="progressbar" aria-label={g.label} aria-valuenow={Math.round(g.share * 100)}>
              <div className="ember h-full origin-left rounded-full transition-[width] duration-700 ease-out" style={{ width: `${g.share * 100}%` }} />
            </div>
            <div className={`mt-1.5 flex items-center gap-0.5 text-[12px] leading-4 ${g.done ? 'font-semibold' : 'text-mute'}`}>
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

function Water({ entries, targets, today, onLog, onDelete, onType }: ViewProps) {
  const ml = statsFor(entries, today).water
  const share = Math.min(1, ml / targets.water)
  const glasses = Math.ceil(targets.water / GLASS)
  const last = entries.filter((e): e is Metric => e.kind === 'metric' && e.metric === 'water' && e.day === today)
    .reduce<Metric | null>((a, b) => (a && a.created > b.created ? a : b), null)
  const add = () => onLog({ kind: 'metric', metric: 'water', value: GLASS, text: `water ${GLASS}ml`, day: today, time: zoned(Date.now()).time })
  return (
    <Card title="Water" Icon={Droplet} aside={`${targets.water / 1000} l goal`} className="col-span-2">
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

function Training({ entries, targets, today, onTab }: ViewProps) {
  const wk = weeks(entries, today, 8)
  const now = wk[7]
  const top = Math.max(1, ...wk.map((w) => w.minutes))
  return (
    <button onClick={() => { tick(); onTab(3) }} className="press block text-left" aria-label={`Training: ${now.sessions} of ${targets.sessions} sessions this week. Open Matrix`}>
      <Card title="Training" Icon={Dumbbell} aside="8 weeks" className="h-full">
        <Big value={String(now.sessions)} unit={`of ${targets.sessions} this week`} />
        <div className="mt-3 flex h-[58px] items-end gap-1">
          {wk.map((w, i) => (
            <div key={w.start} className={`flex-1 rounded-[4px] ${i === 7 && w.minutes ? 'bg-gradient-to-t from-hot to-peach' : w.minutes ? 'bg-[#6e6e73]' : 'bg-line'}`}
              style={{ height: w.minutes ? `${Math.max(8, (w.minutes / top) * 100)}%` : 4 }} />
          ))}
        </div>
      </Card>
    </button>
  )
}

function Protein({ entries, targets, today, onTab }: ViewProps) {
  const p = Math.round(statsFor(entries, today).macros.p)
  return (
    <button onClick={() => { tick(); onTab(1) }} className="press block text-left" aria-label={`Protein: ${p} of ${targets.p} grams. Open Nutrition`}>
      <Card title="Protein" Icon={Beef} className="flex h-full flex-col">
        <div className="mt-2 grid flex-1 place-items-center">
          <Ring share={p / targets.p} size={106} width={11}>
            <div className="display text-[34px] leading-8">{p}</div>
            <div className="text-[12px] leading-4 text-mute">of {targets.p} g</div>
          </Ring>
        </div>
      </Card>
    </button>
  )
}

export function Bento(props: ViewProps) {
  return (
    <div className="space-y-2.5">
      <DailyGoals {...props} />
      <div className="grid grid-cols-2 gap-2.5">
        <Water {...props} />
        <Training {...props} />
        <Protein {...props} />
      </div>
    </div>
  )
}
