import { memo, useState } from 'react'
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react'
import { Empty, Segmented } from '../ui/kit'
import { SwipeRow } from '../ui/SwipeRow'
import { addDays, MONTHS, relDay, shortDate, startOfWeek, WEEKDAYS, zoned, type Day } from '../lib/time'
import type { Event, Task } from '../lib/types'
import type { ViewProps } from './shared'

type Item = Event | Task
const order = (a: Item, b: Item) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '')

export const Agenda = memo(function Agenda({ entries, today, latest, onOpen, onDelete }: ViewProps) {
  const [mode, setMode] = useState<'Day' | 'Week'>('Week')
  const [picked, setPicked] = useState<Day | null>(null)
  const day = picked ?? today
  const pick = (d: Day) => setPicked(d === today ? null : d)
  const start = startOfWeek(day)
  const end = addDays(start, 6)
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  const items = entries
    .filter((e): e is Item => e.kind === 'event' || (e.kind === 'task' && e.hasDue && !e.doneAt)).sort(order)
  const inView = items.filter((e) => (mode === 'Day' ? e.day === day : e.day >= start && e.day <= end))
  // Whatever is further ahead stays visible below, so nothing upcoming is ever hidden.
  const horizon = mode === 'Day' ? day : end
  const later = items.filter((e) => e.day > horizon && e.day >= today)
  const nowTime = zoned(Date.now()).time

  const group = (list: Item[]) => {
    const days = [...new Set(list.map((e) => e.day))]
    return days.map((d) => (
      <section key={d}>
        <h3 className={`border-t border-line bg-raised px-3 py-1 text-[13px] font-semibold ${d === today ? 'text-amber' : 'text-soft'}`}>
          {relDay(d, today)}{Math.abs(Date.parse(d) - Date.parse(today)) <= 864e5 && <span className="font-normal text-mute"> {shortDate(d)}</span>}
        </h3>
        {list.filter((e) => e.day === d).map((e) => {
          const over = d < today || (d === today && !!e.time && (('end' in e && e.end) || e.time) < nowTime)
          const flag = e.kind === 'task' || e.deadline
          return (
            <SwipeRow key={e.id} onDelete={() => onDelete(e)}>
              <button onClick={() => onOpen(e)}
                className={`press-row flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left ${e.id === latest ? 'land' : ''}`}>
                <span className={`num w-11 shrink-0 text-[13px] leading-4 ${over ? 'text-mute' : ''}`}>
                  {e.time ?? <span className="font-sans text-mute">All day</span>}
                  {'end' in e && e.end && <span className="block text-[11px] text-mute">{e.end}</span>}
                </span>
                <span className={`h-7 w-0.5 shrink-0 ${over ? 'bg-edge' : flag ? 'bg-amber' : 'bg-ice'}`} />
                <span className={`min-w-0 flex-1 truncate font-medium ${over ? 'text-mute' : ''}`}>{e.title}</span>
                {flag && <span className="flex shrink-0 items-center gap-1 text-[13px] text-mute"><Flag size={13} className="text-amber" />{e.kind === 'task' ? 'Task due' : 'Deadline'}</span>}
              </button>
            </SwipeRow>
          )
        })}
      </section>
    ))
  }

  const arrow = 'press grid size-11 place-items-center text-soft'
  return (
    <>
      <div className="flex items-center border-b border-line">
        <Segmented label="Range" value={mode} options={['Day', 'Week']} onChange={setMode} />
        <span className="ml-auto text-[14px] text-soft">{MONTHS[+start.slice(5, 7) - 1]} {start.slice(0, 4)}</span>
        {picked && <button onClick={() => setPicked(null)} className="press h-11 px-3 text-[14px] font-semibold text-ice">Today</button>}
        <button className={arrow} aria-label="Previous week" onClick={() => pick(addDays(day, -7))}><ChevronLeft size={20} /></button>
        <button className={arrow} aria-label="Next week" onClick={() => pick(addDays(day, 7))}><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 border-b border-line">
        {week.map((d, i) => {
          const n = items.filter((e) => e.day === d).length
          const on = d === day && (mode === 'Day' || picked)
          return (
            <button key={d} onClick={() => { pick(d); setMode('Day') }} aria-pressed={!!on} aria-label={`${WEEKDAYS[i]} ${shortDate(d)}, ${n} scheduled`}
              className={`press flex h-[58px] flex-col items-center justify-center ${on ? 'bg-fg text-black' : d === today ? 'text-amber' : 'text-soft'}`}>
              <span className="text-[12px] leading-4">{WEEKDAYS[i]}</span>
              <span className="num text-[15px] font-semibold leading-5">{+d.slice(8)}</span>
              <span className="mt-0.5 flex h-[3px] gap-0.5">
                {Array.from({ length: Math.min(n, 4) }, (_, k) => <i key={k} className={`h-[3px] w-1.5 ${on ? 'bg-black' : 'bg-ice'}`} />)}
              </span>
            </button>
          )
        })}
      </div>
      {inView.length ? group(inView)
        : <div className="pt-2"><Empty>Nothing scheduled {mode === 'Day' ? `for ${relDay(day, today).replace(/^T/, 't')}` : 'this week'}. Try “meeting tomorrow at 14:00”.</Empty></div>}
      {later.length > 0 && (
        <>
          <h2 className="border-t border-line px-3 pb-1.5 pt-3 text-[13px] font-semibold text-soft">Later</h2>
          {group(later)}
        </>
      )}
      <div className="border-t border-line" />
    </>
  )
})
