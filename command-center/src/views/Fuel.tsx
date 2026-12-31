import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Line } from '../ui/Charts'
import { EntryRow } from '../ui/EntryRow'
import { Empty, iconButton, Ring, Section } from '../ui/kit'
import { metricValue } from '../lib/parse'
import { mealsOn, series, statsFor } from '../lib/stats'
import { addDays, diffDays, relDay } from '../lib/time'
import { METRICS, type MetricName } from '../lib/types'
import type { ViewProps } from './shared'

function Bar({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const left = Math.round(target - value)
  return (
    <div className="mt-3.5">
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{label}</span>
        <span className="text-[13px] text-mute"><span className="text-[17px] font-bold text-fg">{Math.round(value)}</span> / {target} {unit}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={target} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-fill">
        <div className="bar ember h-full rounded-full" style={{ transform: `translateX(${Math.min(1, value / target) * 100 - 100}%)` }} />
      </div>
      <div className="mt-1 text-[13px] leading-4 text-mute">{left > 0 ? `${left} ${unit} to go` : left === 0 ? 'On target' : `Target reached, ${-left} ${unit} over`}</div>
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
  const kcalLeft = targets.kcal - macros.kcal
  return (
    <>
      <div className="flex items-center justify-between">
        <button className={iconButton} aria-label="Previous day" onClick={() => setBack(back + 1)}><ChevronLeft size={20} /></button>
        <h2 className="text-[20px] font-bold tracking-tight">{relDay(day, today)}</h2>
        <button className={iconButton} aria-label="Next day" disabled={!back} onClick={() => setBack(back - 1)}><ChevronRight size={20} /></button>
      </div>
      <section className="card mt-2.5 p-4">
        <div className="flex items-center gap-4">
          <Ring share={macros.kcal / targets.kcal} size={124} width={13}>
            <div className="display text-[40px] leading-9">{Math.round((macros.kcal / targets.kcal) * 100)}%</div>
          </Ring>
          <div>
            <h3 className="font-semibold">Total calories</h3>
            <p className="display text-[52px] leading-[50px]">{macros.kcal.toLocaleString('en-GB')}</p>
            <p className="text-[13px] text-mute">of {targets.kcal.toLocaleString('en-GB')} kcal, {Math.abs(kcalLeft).toLocaleString('en-GB')} {kcalLeft >= 0 ? 'to go' : 'over'}</p>
          </div>
        </div>
        <Bar label="Protein" value={macros.p} target={targets.p} unit="g" />
        <Bar label="Carbs" value={macros.c} target={targets.c} unit="g" />
        <Bar label="Fat" value={macros.f} target={targets.f} unit="g" />
      </section>
      <Section title="Weight" aside={weights.length > 1 &&
        `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change).toFixed(1)} kg since ${relDay(weights[0].day, today)}`}>
        {weights.length
          ? <div className="card p-3"><Line name="Weight" format={(v) => metricValue('weight', v)}
              points={weights.map((w) => ({ label: relDay(w.day, today), value: w.value }))} /></div>
          : <Empty>No weigh-ins in the last 60 days. Type “weight 78.2kg” to start the trend.</Empty>}
      </Section>
      {others.length > 0 && (
        <Section title="Body stats">
          <div className="grid grid-cols-2 gap-2.5">
            {others.map(({ m, last }) => (
              <button key={m} onClick={() => onOpen(last!)} className="press card p-3 text-left">
                <span className="flex justify-between text-[13px]"><b className="font-semibold">{METRICS[m].label}</b><span className="text-mute">{relDay(last!.day, today)}</span></span>
                <span className="display mt-1 block text-[34px] leading-9">{metricValue(m, last!.value)}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      <Section title="Meals" aside={meals.length > 0 && `${meals.length} logged`}>
        {meals.map((e) => (
          <EntryRow key={e.id} entry={e} today={today} time={e.time ?? ''} land={e.id === latest} onOpen={() => onOpen(e)} onDelete={() => onDelete(e)} />
        ))}
        {!meals.length && <Empty>No food logged {back ? 'that day' : 'yet today'}.</Empty>}
      </Section>
    </>
  )
})
