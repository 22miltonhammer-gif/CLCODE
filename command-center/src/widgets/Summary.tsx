import { ChartPie, Plus } from 'lucide-react'
import { tick } from '../lib/haptics'
import { statsFor } from '../lib/stats'
import { zoned } from '../lib/time'
import type { ViewProps } from '../views/shared'
import { useStore } from '../lib/store'
import { useTraining } from '../training/ui'
import { Card } from '../ui/kit'
import { BLOCKS } from './model'
import { valueOf } from './values'

const GLASS = 250
const num = (v: number) => v.toLocaleString('en-GB', { maximumFractionDigits: 2 })

/** Calories, water and training at a glance: one ring each, with the numbers beside them. */
export function Summary({ entries, targets, today, onTab, onLog }: ViewProps) {
  const { t } = useTraining()
  const { habits, weightGoal } = useStore()
  const { kcal: eaten } = statsFor(entries, today).macros
  const water = statsFor(entries, today).water
  // The same count as the Workouts widget, so the two can't disagree.
  const week = valueOf({ id: '', type: 'stat', size: 'small', stat: 'workouts', period: 'week' }, { entries, targets, today, t, habits, weightGoal })
  const kcal = Math.round(eaten), left = targets.kcal - kcal
  const trained = statsFor(entries, today).workouts > 0
  const rows = [
    { label: 'Calories', color: '#ff5500', share: eaten / targets.kcal, text: num(kcal), of: `of ${num(targets.kcal)} kcal`, note: left > 0 ? `${num(left)} left` : left ? `${num(-left)} over` : 'On target', tab: 1 },
    { label: 'Water', color: '#ffb27a', share: water / targets.water, text: num(water / 1000), of: `of ${num(targets.water / 1000)} l`, note: water >= targets.water ? 'Goal reached' : `${num((targets.water - water) / 1000)} l left`, tab: 1 },
    { label: 'Training', color: '#fff', share: week.value! / week.goal!, text: week.text, of: `of ${week.goal} this week`, note: trained ? 'Trained today' : week.value! >= week.goal! ? 'Goal reached' : 'Not yet today', tab: 4 },
  ]
  return (
    <Card title={BLOCKS.summary} Icon={ChartPie} aside="Today">
      <div className="mt-2 flex items-center gap-4">
        <svg viewBox="0 0 160 160" fill="none" strokeWidth="17" className="w-[44%] max-w-[176px] shrink-0 -rotate-90" aria-hidden>
          {rows.map(({ label, color, share }, i) => {
            const r = 70 - i * 21, len = 2 * Math.PI * r
            return (
              <g key={label} stroke={color}>
                <circle cx="80" cy="80" r={r} opacity=".17" />
                {share > 0 && <circle cx="80" cy="80" r={r} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - Math.min(1, share))} className="transition-[stroke-dashoffset] duration-700 ease-out" />}
              </g>
            )
          })}
        </svg>
        <ul className="min-w-0 flex-1">
          {rows.map(({ label, color, text, of, note, tab }) => (
            <li key={label} className="flex items-center border-t border-line first:border-0">
              <button onClick={() => { tick(); onTab(tab) }} aria-label={`${label}: ${text} ${of}. ${note}. Open`} className="press min-w-0 flex-1 py-2 text-left">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-4"><i className="size-2 shrink-0 rounded-full" style={{ background: color }} />{label}</span>
                <span className="mt-0.5 block whitespace-nowrap text-[12px] leading-4 text-mute"><span className="display mr-1 text-[32px] leading-[32px] text-fg">{text}</span>{of}</span>
                <span className="block text-[12px] leading-4 text-mute">{note}</span>
              </button>
              {label === 'Water' && (
                <button aria-label={`Add ${GLASS} millilitres`} className="press -mr-1 grid size-11 shrink-0 place-items-center rounded-full bg-line"
                  onClick={() => { tick(); onLog({ kind: 'metric', metric: 'water', value: GLASS, text: `water ${GLASS}ml`, day: today, time: zoned(Date.now()).time }) }}>
                  <Plus size={20} strokeWidth={2.75} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
