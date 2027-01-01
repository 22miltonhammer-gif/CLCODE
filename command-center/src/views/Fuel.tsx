import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { EntryRow } from '../ui/EntryRow'
import { Bars } from '../ui/Charts'
import { Card, Col, COLUMNS, Empty, iconButton, Ring, Section } from '../ui/kit'
import { metricValue } from '../lib/parse'
import { mealsOn, series, statsFor } from '../lib/stats'
import { useWide } from '../lib/wide'
import { tick } from '../lib/haptics'
import { Button, useNav } from '../training/ui'
import { addDays, relDay } from '../lib/time'
import { METRICS, type MetricName } from '../lib/types'
import type { ViewProps } from './shared'
import { WeightSection } from './Weight'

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

const OTHERS: MetricName[] = ['hrv', 'rhr', 'steps', 'bodyfat']

export const Fuel = memo(function Fuel({ entries, targets, today, latest, onOpen, onDelete }: ViewProps) {
  const [back, setBack] = useState(0)
  const nav = useNav()
  const day = addDays(today, -back)
  const { macros } = statsFor(entries, day)
  const meals = mealsOn(entries, day)
  const others = OTHERS.map((m) => ({ m, last: series(entries, m).at(-1) })).filter((o) => o.last)
  const kcalLeft = targets.kcal - macros.kcal
  const wide = useWide()
  const fortnight = Array.from({ length: 14 }, (_, i) => { const d = addDays(day, i - 13); return { label: relDay(d, today), value: statsFor(entries, d).macros.kcal } })
  const chart = fortnight.some((p) => p.value) && <Card title="Calories" aside="14 days" className="mt-6"><Bars name="Calories per day" format={(v) => `${v.toLocaleString('en-GB')} kcal`} points={fortnight} /></Card>
  return (
    <Col className={COLUMNS}><Col>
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
      </Col><Col className="row-span-2 [&>section:first-child]:mt-0">
      <WeightSection entries={entries} today={today} />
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
      {wide && chart}
      </Col><Col>
      <Section title="Meals" aside={meals.length > 0 && `${meals.length} logged`}>
        {meals.map((e) => (
          <EntryRow key={e.id} entry={e} today={today} time={e.time ?? ''} land={e.id === latest} onOpen={() => onOpen(e)} onDelete={() => onDelete(e)} />
        ))}
        {!meals.length && <Empty>No food logged {back ? 'that day' : 'yet today'}.</Empty>}
        <Button kind="plain" className="w-full" onClick={() => { tick(); nav.push({ name: 'meals', day }) }}><Plus size={18} /> Add a saved or earlier meal</Button>
      </Section>
      {!wide && chart}
    </Col></Col>
  )
})
