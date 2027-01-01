import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight, Flag, Plus, Repeat } from 'lucide-react'
import { Empty, iconButton, Segmented } from '../ui/kit'
import { Button, useNav } from '../training/ui'
import { SwipeRow } from '../ui/SwipeRow'
import { scheduled, seriesOf, upcoming } from '../lib/repeat'
import { addDays, MONTHS, relDay, relInline, shortDate, startOfWeek, WEEKDAYS, zoned, type Day } from '../lib/time'
import type { Event, Task } from '../lib/types'
import type { ViewProps } from './shared'

type Item = Event | Task
const order = (a: Item, b: Item) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '')

export const Agenda = memo(function Agenda({ entries, today, latest, onOpen, onDelete }: ViewProps) {
  const [mode, setMode] = useState<'Day' | 'Week'>('Week')
  const [picked, setPicked] = useState<Day | null>(null)
  const nav = useNav()
  const day = picked ?? today
  const pick = (d: Day) => setPicked(d === today ? null : d)
  const start = startOfWeek(day)
  const end = addDays(start, 6)
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  const all = entries.filter((e): e is Item => e.kind === 'event' || e.kind === 'task')
  const items = scheduled(all, start, end, today).sort(order)
  const inView = items.filter((e) => (mode === 'Week' || e.day === day))
  // Whatever is further ahead stays visible below, so nothing upcoming is ever hidden. Repeating ones show their next date.
  const horizon = mode === 'Day' ? day : end
  const later = upcoming(all, horizon >= today ? addDays(horizon, 1) : today, today).sort(order)
  const nowTime = zoned(Date.now()).time

  const group = (list: Item[]) => {
    const days = [...new Set(list.map((e) => e.day))]
    return days.map((d) => (
      <section key={d} className="mt-4">
        <h3 className={`mb-2 text-[17px] font-bold ${d === today ? 'text-hot-text' : ''}`}>
          {relDay(d, today)}{Math.abs(Date.parse(d) - Date.parse(today)) <= 864e5 && <span className="font-normal text-mute"> {shortDate(d)}</span>}
        </h3>
        {list.filter((e) => e.day === d).map((e) => {
          const over = d < today || (d === today && !!e.time && (('end' in e && e.end) || e.time) < nowTime)
          const flag = e.kind === 'task' || e.deadline
          return (
            <SwipeRow key={e.id} onDelete={() => onDelete(e)}>
              <button onClick={() => onOpen(e)}
                className={`press-row flex min-h-[62px] w-full items-center gap-3 px-3 py-1.5 text-left ${seriesOf(e.id) === latest ? 'land' : ''}`}>
                <span className={`w-11 shrink-0 font-bold leading-[18px] ${over ? 'text-mute' : ''}`}>
                  {e.time ?? <span className="text-[13px] font-medium text-mute">All day</span>}
                  {'end' in e && e.end && <span className="block text-[12px] font-medium text-mute">{e.end}</span>}
                </span>
                <span className={`h-9 w-1 shrink-0 rounded-full ${over ? 'bg-fill' : 'bg-hot'}`} />
                <span className={`min-w-0 flex-1 truncate font-semibold ${over ? 'text-mute' : ''}`}>{e.title}</span>
                {e.repeat && <Repeat size={15} className="shrink-0 text-mute" aria-label="Repeats" />}
                {flag && <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-hot/15 px-2 text-[12px] font-semibold text-hot-text"><Flag size={12} strokeWidth={2.5} />{e.kind === 'task' ? 'Task due' : 'Deadline'}</span>}
              </button>
            </SwipeRow>
          )
        })}
      </section>
    ))
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Segmented label="Range" value={mode} options={['Day', 'Week']} onChange={setMode} />
        <span className="ml-auto text-[14px] font-semibold">{MONTHS[+start.slice(5, 7) - 1]} {start.slice(0, 4)}</span>
        {picked && <button onClick={() => setPicked(null)} className="press h-11 min-w-11 px-1 text-[14px] font-semibold text-hot-text">Today</button>}
        <button className={iconButton} aria-label="Previous week" onClick={() => pick(addDays(day, -7))}><ChevronLeft size={20} /></button>
        <button className={iconButton} aria-label="Next week" onClick={() => pick(addDays(day, 7))}><ChevronRight size={20} /></button>
      </div>
      <div className="card mt-2.5 grid grid-cols-7 p-1">
        {week.map((d, i) => {
          const n = items.filter((e) => e.day === d).length
          const on = d === day && (mode === 'Day' || picked)
          return (
            <button key={d} onClick={() => { pick(d); setMode('Day') }} aria-pressed={!!on} aria-label={`${WEEKDAYS[i]} ${shortDate(d)}, ${n} scheduled`}
              className={`press flex h-[62px] flex-col items-center justify-center rounded-[12px] ${on ? 'bg-hot text-black' : d === today ? 'text-hot-text' : 'text-soft'}`}>
              <span className="text-[12px] leading-4">{WEEKDAYS[i]}</span>
              <span className="text-[17px] font-bold leading-5">{+d.slice(8)}</span>
              <span className="mt-0.5 flex h-1 gap-0.5">
                {Array.from({ length: Math.min(n, 4) }, (_, k) => <i key={k} className={`h-1 w-1 rounded-full ${on ? 'bg-black' : 'bg-hot'}`} />)}
              </span>
            </button>
          )
        })}
      </div>
      {inView.length ? group(inView)
        : <div className="pt-4"><Empty>Nothing scheduled {mode === 'Day' ? `for ${relInline(day, today)}` : 'this week'}. Try “meeting tomorrow at 14:00”.</Empty></div>}
      <Button kind="plain" className="mt-4 w-full" onClick={() => nav.push({ name: 'newEvent', day })}><Plus size={18} /> New event or task</Button>
      {later.length > 0 && (
        <>
          <h2 className="mt-6 text-[20px] font-bold tracking-tight">Later</h2>
          {group(later)}
        </>
      )}
    </>
  )
})
