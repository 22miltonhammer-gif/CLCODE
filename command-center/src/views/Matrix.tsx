import { memo } from 'react'
import { Bars } from '../ui/Charts'
import { Card, Empty } from '../ui/kit'
import { minutesLabel } from '../lib/parse'
import { habit, loggedDays, statsFor, streaks, weeks, type DayStats } from '../lib/stats'
import { addDays, isDay, MONTHS, shortDate, startOfWeek, YEAR, type Day } from '../lib/time'
import type { Entry } from '../lib/types'
import type { ViewProps } from './shared'

/** One dot per day, one row per month. */
function Year({ entries, today }: { entries: Entry[]; today: Day }) {
  const days = loggedDays(entries)
  let count = 0
  const dots = MONTHS.flatMap((_, m) =>
    Array.from({ length: 31 }, (_, i) => {
      const d = `${YEAR}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
      if (!isDay(d)) return null
      const on = d <= today && days.has(d)
      if (on) count++
      return <circle key={d} cx={35 + i * 9.6} cy={7 + m * 12} r={d === today ? 4.2 : 3.4}
        fill={on ? '#ff5500' : '#38383b'} stroke={d === today ? '#fff' : 'none'} strokeWidth="1.5" />
    }))
  return (
    <Card title={String(YEAR)} aside={`${count} of 365 days logged`} className="mt-2.5">
      <svg viewBox="0 0 332 146" className="mt-3 block w-full" role="img" aria-label={`${count} days logged in ${YEAR}`}>
        {MONTHS.map((m, i) => <text key={m} x="0" y={11 + i * 12} fontSize="10" fill="#98989f">{m}</text>)}
        {dots}
      </svg>
    </Card>
  )
}

const WEEKS = 12
function Habit({ label, entries, today, test }: { label: string; entries: Entry[]; today: Day; test: (d: DayStats) => boolean }) {
  const { total, run } = habit(entries, today, test)
  const first = addDays(startOfWeek(today), -7 * (WEEKS - 1))
  return (
    <Card title={label}>
      <p className="mt-0.5 text-[12px] leading-4 text-mute">{total} {total === 1 ? 'day' : 'days'}, {run} in a row</p>
      <svg viewBox="0 0 144 84" className="mt-2 block w-full" role="img" aria-label={`${label}, last ${WEEKS} weeks`}>
        {Array.from({ length: WEEKS * 7 }, (_, i) => {
          const d = addDays(first, i)
          if (d > today) return null
          const on = test(statsFor(entries, d))
          return <rect key={d} x={Math.floor(i / 7) * 12 + 1} y={(i % 7) * 12 + 1} width="10" height="10" rx="3"
            fill={on ? '#ff5500' : '#2f2f32'} stroke={d === today ? '#fff' : 'none'} strokeWidth="1.5" />
        })}
      </svg>
    </Card>
  )
}

export const Matrix = memo(function Matrix({ entries, targets, today }: ViewProps) {
  const { current, best } = streaks(entries, today)
  const wk = weeks(entries, today, 12)
  const active = Array.from({ length: 30 }, (_, i) => statsFor(entries, addDays(today, -i))).filter((d) => d.any).length
  const habits: [string, (d: DayStats) => boolean][] = [
    ['Protein goal', (d) => d.macros.p >= targets.p],
    ['Trained', (d) => d.workouts > 0],
    ['Water goal', (d) => d.water >= targets.water],
    ['Task done', (d) => d.tasksDone > 0],
  ]
  const points = (f: (w: (typeof wk)[number]) => number) =>
    wk.map((w, i) => ({ label: i === 11 ? 'This week' : `Week of ${shortDate(w.start)}`, value: f(w) }))
  const volume = points((w) => w.volume)
  return (
    <>
      <dl className="grid grid-cols-3 gap-2.5">
        {([['Streak', current, 'days'], ['Best streak', best, 'days'], ['Last 30 days', active, 'logged']] as const).map(([label, v, unit], i) => (
          <div key={label} className={`flex flex-col rounded-[16px] p-3 ${i ? 'card' : 'border border-hot bg-hot text-black'}`}>
            <dt className="text-[13px] font-semibold leading-4">{label}</dt>
            <dd className={`mt-1 text-[13px] ${i ? 'text-mute' : ''}`}>
              <span className={`display text-[40px] leading-10 ${i ? 'text-fg' : ''}`}>{v}</span> {v === 1 && unit === 'days' ? 'day' : unit}
            </dd>
          </div>
        ))}
      </dl>
      <Year entries={entries} today={today} />
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        {habits.map(([label, test]) => <Habit key={label} label={label} entries={entries} today={today} test={test} />)}
      </div>
      <div className="mt-2.5 space-y-2.5">
        <Card title="Weekly consistency" aside="12 weeks">
          <Bars name="Days logged per week" max={7} format={(v) => `${v} of 7 days`} points={points((w) => w.logged)} />
        </Card>
        <Card title="Training time" aside="12 weeks">
          <Bars name="Training time per week" format={(v) => minutesLabel(Math.round(v))} points={points((w) => w.minutes)} />
        </Card>
        {volume.some((p) => p.value)
          ? <Card title="Lifting volume" aside="12 weeks"><Bars name="Weight lifted per week" format={(v) => `${Math.round(v).toLocaleString('en-GB')} kg`} points={volume} /></Card>
          : <Empty>To chart lifting volume, log sets, reps and weight, like “squat 3x12 5kg”.</Empty>}
        <Card title="Tasks completed" aside="12 weeks">
          <Bars name="Tasks completed per week" format={(v) => `${v} ${v === 1 ? 'task' : 'tasks'}`} points={points((w) => w.tasks)} />
        </Card>
      </div>
    </>
  )
})
