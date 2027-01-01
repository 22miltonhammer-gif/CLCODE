import { useState } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, NotebookText } from 'lucide-react'
import { tick } from '../lib/haptics'
import { minutesLabel } from '../lib/parse'
import { remarks, reviewId, reviewWeek, weekOf, type Week } from '../lib/review'
import { change, put, useStore } from '../lib/store'
import { addDays, longDate, relDay, shortDate, startOfWeek, type Day } from '../lib/time'
import type { Note } from '../lib/types'
import { Screen, Title, useDay, useNav } from '../training/ui'
import { Card, Empty, iconButton } from '../ui/kit'
import type { ViewProps } from '../views/shared'
import { PatternCards } from './Mood'

const num = (v: number, d = 0) => v.toLocaleString('en-GB', { maximumFractionDigits: d })
const range = (s: Day) => `${shortDate(s)} to ${shortDate(addDays(s, 6))}`

type Row = { label: string; now?: number; before?: number; show: (v: number) => string; note?: string }
const rows = (w: Week, p: Week): Row[] => [
  { label: 'Workouts', now: w.workouts, before: p.workouts, show: num, note: w.minutes ? minutesLabel(w.minutes) : undefined },
  { label: 'Calories a day', now: w.kcal, before: p.kcal, show: num, note: w.food ? `${w.food} ${w.food === 1 ? 'day' : 'days'} with food` : undefined },
  { label: 'Protein a day', now: w.protein, before: p.protein, show: (v) => `${num(v)} g`, note: w.food ? `goal on ${w.proteinDays}` : undefined },
  { label: 'Water a day', now: w.water && w.water / 1000, before: p.water && p.water / 1000, show: (v) => `${num(v, 1)} l`, note: w.water ? `goal on ${w.waterDays}` : undefined },
  { label: 'Tasks done', now: w.tasks, before: p.tasks, show: num },
  { label: 'Focus', now: w.focus, before: p.focus, show: minutesLabel },
  { label: 'Mood', now: w.mood, before: p.mood, show: (v) => `${num(v, 1)} of 5` },
  { label: 'Energy', now: w.energy, before: p.energy, show: (v) => `${num(v, 1)} of 5` },
  { label: 'Weight', now: w.weight?.to, before: w.weight?.from, show: (v) => `${num(v, 1)} kg` },
]

/** What you write about a week is a note in the log, so it is searchable and in every backup. */
function Reflection({ start }: { start: Day }) {
  const { entries, today } = useDay()
  const id = reviewId(start)
  const note = entries.find((e): e is Note => e.id === id && e.kind === 'note')
  const save = (v: string) => {
    const title = v.trim()
    if (title === (note?.title ?? '')) return
    if (!title) return change([], [id])
    const end = addDays(start, 6)
    put({ ...(note ?? { id, kind: 'note', created: Date.now(), day: end < today ? end : today }), title, text: title } as Note)
  }
  return <textarea key={start} defaultValue={note?.title} onBlur={(e) => save(e.target.value)} maxLength={2000} rows={4} aria-label="Your notes on this week" placeholder="What do you want to remember about this week?"
    className="w-full resize-none select-text rounded-[14px] border border-line bg-card px-4 py-3 text-[17px] leading-6 outline-none placeholder:text-mute focus:border-hot" />
}

export function ReviewPage({ week }: { week?: Day }) {
  const { targets, habits } = useStore()
  const { entries, today } = useDay()
  const [start, setStart] = useState(week ?? reviewWeek(today))
  const w = weekOf(entries, targets, habits, start, today), p = weekOf(entries, targets, habits, addDays(start, -7), today)
  const { good, next } = remarks(w, p, targets)
  const list = rows(w, p).filter((r) => r.now || r.before)
  const shift = (n: number) => { tick(); setStart(addDays(start, n * 7)) }
  return (
    <Screen title="Weekly review">
      <div className="flex items-center justify-between">
        <button className={iconButton} aria-label="Previous week" onClick={() => shift(-1)}><ChevronLeft size={20} /></button>
        <div className="text-center"><h3 className="text-[19px] font-bold leading-6">{range(start)}</h3><p className="text-[13px] leading-4 text-mute">{w.over ? start === addDays(startOfWeek(today), -7) ? 'Last week' : 'Finished' : 'Still going'}, {w.logged} of 7 days logged</p></div>
        <button className={iconButton} aria-label="Next week" disabled={start >= startOfWeek(today)} onClick={() => shift(1)}><ChevronRight size={20} /></button>
      </div>
      <div className="desk:mt-2 desk:grid desk:grid-cols-2 desk:items-start desk:gap-6">
        <div>
          {good.length > 0 && <><Title>Went well</Title><ul className="card px-4 py-1">{good.map((t) => <li key={t} className="flex gap-2.5 border-t border-line py-2.5 first:border-0"><Check size={18} strokeWidth={2.75} className="mt-px shrink-0 text-hot-text" aria-hidden />{t}</li>)}</ul></>}
          {next.length > 0 && <><Title>To try next</Title><ul className="card px-4 py-1">{next.map((t) => <li key={t} className="flex gap-2.5 border-t border-line py-2.5 first:border-0"><ArrowRight size={18} strokeWidth={2.5} className="mt-px shrink-0 text-peach" aria-hidden />{t}</li>)}</ul></>}
          {w.best && <p className="px-1 pt-3 text-[14px] text-mute">Your fullest day was {longDate(w.best)}.</p>}
          <Title>In your words</Title>
          <Reflection start={start} />
        </div>
        <div>
          <Title aside="Week before">In numbers</Title>
          {list.length ? <dl className="card px-4 py-1">{list.map((r) => (
            <div key={r.label} className="flex min-h-[52px] items-center gap-3 border-t border-line py-1.5 first:border-0">
              <dt className="min-w-0 flex-1 font-semibold leading-5">{r.label}{r.note && <span className="block text-[13px] font-normal leading-4 text-mute">{r.note}</span>}</dt>
              <dd className="display whitespace-nowrap text-[26px]">{r.now === undefined ? '–' : r.show(r.now)}</dd>
              <dd className="w-[72px] whitespace-nowrap text-right text-[14px] text-mute">{r.before === undefined ? '–' : r.show(r.before)}</dd>
            </div>
          ))}</dl> : <Empty>Nothing was logged this week or the one before.</Empty>}
          {w.habits.length > 0 && <><Title>Habits</Title><ul className="card px-4 py-1">{w.habits.map((h) => (
            <li key={h.id} className="flex min-h-11 items-center gap-3 border-t border-line first:border-0">
              <span className="min-w-0 flex-1 truncate">{h.name}</span>
              <span className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-fill"><i className="block h-full rounded-full bg-hot" style={{ width: `${Math.min(1, h.done / h.goal) * 100}%` }} /></span>
              <span className="w-12 shrink-0 text-right text-[14px] text-mute">{h.done} of {h.goal}</span>
            </li>))}</ul></>}
          <Title>Patterns</Title>
          <PatternCards />
        </div>
      </div>
    </Screen>
  )
}

/** This week so far, next to the one before. */
export function ReviewCard({ entries, targets, today }: ViewProps) {
  const { habits } = useStore()
  const nav = useNav()
  const start = startOfWeek(today)
  const w = weekOf(entries, targets, habits, start, today)
  const look = reviewWeek(today)
  const open = (week: Day) => { tick(); nav.push({ name: 'review', week }) }
  const cells = [['days logged', w.logged], ['workouts', w.workouts], ['tasks done', w.tasks]] as const
  return (
    <Card title="This week" Icon={NotebookText} aside={`since ${relDay(start, today).replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase())}`}>
      <button onClick={() => open(start)} aria-label="This week. Open" className="press mt-2 grid w-full grid-cols-3 text-left">
        {cells.map(([label, v]) => <span key={label} className="text-[13px] leading-4 text-mute"><span className="display block text-[40px] leading-10 text-fg">{v}</span>{label}</span>)}
      </button>
      {look !== start && <button onClick={() => open(look)} className="press mt-2 h-11 w-full rounded-[12px] bg-line text-[14px] font-semibold">Look back on last week</button>}
    </Card>
  )
}
