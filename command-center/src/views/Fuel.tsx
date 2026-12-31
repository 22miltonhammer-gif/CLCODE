import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Line } from '../ui/Charts'
import { EntryRow } from '../ui/EntryRow'
import { Empty, Section } from '../ui/kit'
import { metricValue } from '../lib/parse'
import { mealsOn, series, statsFor } from '../lib/stats'
import { addDays, diffDays, relDay } from '../lib/time'
import { METRICS, type MetricName } from '../lib/types'
import type { ViewProps } from './shared'

/** Ice while filling, emerald once there. Amber only when well past, not for a few grams over. */
function Bar({ label, value, target, unit, floor }: { label: string; value: number; target: number; unit: string; floor?: boolean }) {
  const share = value / target
  const color = !floor && share > 1.15 ? 'bg-amber' : share >= 0.95 ? 'bg-emerald' : 'bg-ice'
  const left = Math.round(target - value)
  return (
    <div className="border-t border-line px-3 py-2">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        <span className="num text-[13px]">{Math.round(value)}<span className="text-mute"> / {target} {unit}</span></span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={target} className="mt-1.5 h-1.5 bg-line">
        <div className={`bar h-full ${color}`} style={{ transform: `scaleX(${Math.min(1, share)})` }} />
      </div>
      <div className="mt-1 text-[13px] leading-4 text-mute">{left > 0 ? `${left} ${unit} to go` : left === 0 ? 'On target' : `${-left} ${unit} over`}</div>
    </div>
  )
}

const OTHERS: MetricName[] = ['hrv', 'rhr', 'sleep', 'steps', 'bodyfat']

export const Fuel = memo(function Fuel({ entries, targets, today, latest, onOpen, onDelete }: ViewProps) {
  const [back, setBack] = useState(0)
  const day = addDays(today, -back)
  const { macros } = statsFor(entries, day)
  const meals = mealsOn(entries, day)
  const weights = series(entries, 'weight').filter((w) => diffDays(today, w.day) < 60)
  const change = weights.length > 1 ? weights.at(-1)!.value - weights[0].value : 0
  const others = OTHERS.map((m) => ({ m, last: series(entries, m).at(-1) })).filter((o) => o.last)
  const arrow = 'press grid size-11 place-items-center text-soft disabled:text-edge'
  return (
    <>
      <div className="flex items-center justify-between">
        <button className={arrow} aria-label="Previous day" onClick={() => setBack(back + 1)}><ChevronLeft size={20} /></button>
        <h2 className="text-[15px] font-semibold">{relDay(day, today)}</h2>
        <button className={arrow} aria-label="Next day" disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight size={20} /></button>
      </div>
      <Bar label="Protein" value={macros.p} target={targets.p} unit="g" floor />
      <Bar label="Carbs" value={macros.c} target={targets.c} unit="g" />
      <Bar label="Fat" value={macros.f} target={targets.f} unit="g" />
      <Bar label="Calories" value={macros.kcal} target={targets.kcal} unit="kcal" />
      <div className="border-t border-line" />
      <Section title="Weigh-ins" aside={weights.length > 1 &&
        `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change).toFixed(1)} kg since ${relDay(weights[0].day, today)}`}>
        {weights.length
          ? <Line name="Weight" color="#8fd3ff" format={(v) => metricValue('weight', v)}
              points={weights.map((w) => ({ label: relDay(w.day, today), value: w.value }))} />
          : <Empty>No weigh-ins in the last 60 days. Type “weight 78.2kg” to start the trend.</Empty>}
      </Section>
      {others.length > 0 && (
        <Section title="Latest readings">
          <dl>
            {others.map(({ m, last }) => (
              <button key={m} onClick={() => onOpen(last!)} className="press-row flex min-h-11 w-full items-center border-t border-line px-3 text-left">
                <dt className="flex-1 font-medium">{METRICS[m].label}</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="text-[13px] text-mute">{relDay(last!.day, today)}</span>
                  <span className="num w-24 text-right text-[13px]">{metricValue(m, last!.value)}</span>
                </dd>
              </button>
            ))}
          </dl>
        </Section>
      )}
      <Section title="Meals" aside={meals.length > 0 && meals.length}>
        {meals.map((e) => (
          <EntryRow key={e.id} entry={e} today={today} time={e.time ?? ''} land={e.id === latest} onOpen={() => onOpen(e)} onDelete={() => onDelete(e)} />
        ))}
        {!meals.length && <Empty>No food logged {back ? 'that day' : 'yet today'}.</Empty>}
      </Section>
    </>
  )
})
