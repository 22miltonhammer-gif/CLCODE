import { memo } from 'react'
import { Bars } from '../ui/Charts'
import { Empty, Section } from '../ui/kit'
import { minutesLabel } from '../lib/parse'
import { hitProtein, statsFor, streaks, weeks, type DayStats } from '../lib/stats'
import { addDays, relDay, shortDate, WEEKDAYS, weekday } from '../lib/time'
import type { ViewProps } from './shared'

const DAYS = 14

export const Matrix = memo(function Matrix({ entries, targets, today }: ViewProps) {
  const { current, best } = streaks(entries, today)
  const wk = weeks(entries, today, 12)
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1))
  const active = Array.from({ length: 30 }, (_, i) => statsFor(entries, addDays(today, -i))).filter((d) => d.any).length
  const rows: [string, (d: DayStats) => boolean][] = [
    ['Food logged', (d) => d.meals > 0],
    ['Protein target', (d) => hitProtein(d, targets)],
    ['Trained', (d) => d.workouts > 0],
    ['Task done', (d) => d.tasksDone > 0],
    ['Body stats', (d) => d.metrics > 0],
  ]
  const points = (f: (w: (typeof wk)[number]) => number) =>
    wk.map((w, i) => ({ label: i === 11 ? 'This week' : `Week of ${shortDate(w.start)}`, value: f(w) }))
  const volume = points((w) => w.volume)
  return (
    <>
      <dl className="grid grid-cols-3 divide-x divide-line border-b border-line">
        {([['Current streak', current], ['Best streak', best], ['Last 30 days', active]] as const).map(([label, v], i) => (
          <div key={label} className="flex flex-col px-3 py-2">
            <dt className="text-[13px] text-mute">{label}</dt>
            <dd className="text-[24px] font-semibold leading-7">{v}<span className="text-[13px] font-normal text-mute"> {i === 2 ? 'logged' : v === 1 ? 'day' : 'days'}</span></dd>
          </div>
        ))}
      </dl>
      <Section title="Last 14 days">
        <table className="mb-3 w-full table-fixed pr-3">
          <thead>
            <tr>
              <th className="w-[108px]"><span className="sr-only">Habit</span></th>
              {days.map((d) => (
                <th key={d} className={`text-[11px] font-normal ${d === today ? 'text-amber' : 'text-mute'}`}>
                  <abbr title={relDay(d, today)} className="no-underline">{WEEKDAYS[weekday(d)][0]}</abbr>
                </th>
              ))}
              <th className="w-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, test]) => (
              <tr key={label}>
                <th className="h-[22px] whitespace-nowrap pl-3 text-left text-[13px] font-normal text-soft">{label}</th>
                {days.map((d) => {
                  const hit = test(statsFor(entries, d))
                  return <td key={d} className="p-px"><div className={`h-[18px] ${hit ? 'bg-emerald' : 'bg-line'}`}><span className="sr-only">{hit ? 'Yes' : 'No'}</span></div></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section title="Weekly consistency" aside="12 weeks">
        <Bars name="Days logged per week" color="#1fd28a" max={7} format={(v) => `${v} of 7 days`} points={points((w) => w.logged)} />
      </Section>
      <Section title="Training time" aside="12 weeks">
        <Bars name="Training time per week" color="#ffb020" format={(v) => minutesLabel(Math.round(v))} points={points((w) => w.minutes)} />
      </Section>
      <Section title="Lifting volume" aside="12 weeks">
        {volume.some((p) => p.value)
          ? <Bars name="Weight lifted per week" color="#ffb020" format={(v) => `${Math.round(v).toLocaleString('en-GB')} kg`} points={volume} />
          : <Empty>Log sets, reps and weight, like “squat 3x12 5kg”.</Empty>}
      </Section>
      <Section title="Tasks completed" aside="12 weeks">
        <Bars name="Tasks completed per week" color="#8fd3ff" format={(v) => `${v} ${v === 1 ? 'task' : 'tasks'}`} points={points((w) => w.tasks)} />
      </Section>
    </>
  )
})
