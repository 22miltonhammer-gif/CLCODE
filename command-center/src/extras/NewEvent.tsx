import { useState } from 'react'
import { lineOf, minutesOf, timeOf } from '../lib/line'
import { parse } from '../lib/parse'
import { findRule } from '../lib/repeat'
import { isDay, relInline } from '../lib/time'
import type { Event, Task } from '../lib/types'
import { Button, Chips, field, Screen, Title, useDay, useNav } from '../training/ui'
import { Segmented } from '../ui/kit'

const label = 'block pb-1 text-[13px] text-mute'

/** An event or task from fields instead of a line. What is written down is the line that would have made it. */
export function NewEvent({ day: d, time: t, end: e }: { day: string; time?: string; end?: string }) {
  const { today, log } = useDay()
  const nav = useNav()
  const [kind, setKind] = useState<'Event' | 'Task'>('Event')
  const [title, setTitle] = useState('')
  const [day, setDay] = useState(d)
  const [time, setTime] = useState(t ?? '')
  const [end, setEnd] = useState(e ?? '')
  const [pri, setPri] = useState<'1' | '2' | '3'>('2')
  const ok = !!title.trim() && isDay(day)
  const save = () => {
    if (!ok) return
    const name = title.trim()
    const base = { day, ...(time && { time }) }
    const made = (kind === 'Event'
      ? { kind: 'event', title: name, ...base, ...(time && end && end !== time && { end }) }
      : { kind: 'task', title: name, ...base, pri: +pri, hasDue: true }) as Omit<Event, 'id' | 'text' | 'created'> | Omit<Task, 'id' | 'text' | 'created'>
    const text = lineOf(made as Event)
    // "Yoga every monday" as a name means what it says.
    const read = findRule(name) ? parse(text, Date.now(), made.kind)?.draft : undefined
    nav.pop()
    log(read?.kind === made.kind && 'repeat' in read && read.repeat ? read : { ...made, text })
  }
  // Moving the start keeps the length.
  const start = (v: string) => {
    if (v && time && end) setEnd(timeOf((minutesOf(v) + ((minutesOf(end) - minutesOf(time) + 1440) % 1440)) % 1440))
    setTime(v)
  }
  return (
    <Screen title={kind === 'Event' ? 'New event' : 'New task'} footer={<Button className="w-full" disabled={!ok} onClick={save}>Add {ok && isDay(day) ? `for ${relInline(day, today)}${time ? ` at ${time}` : ''}` : kind.toLowerCase()}</Button>}>
      <form onSubmit={(x) => { x.preventDefault(); save() }}>
        <div className="flex pb-4"><Segmented label="Kind" value={kind} options={['Event', 'Task'] as const} onChange={setKind} /></div>
        <label><span className={label}>Name</span>
          <input autoFocus className={field} value={title} onChange={(x) => setTitle(x.target.value)} maxLength={120} placeholder={kind === 'Event' ? 'Dentist' : 'Send invoice'} enterKeyHint="done" autoComplete="off" /></label>
        <label className="mt-3 block"><span className={label}>{kind === 'Event' ? 'Day' : 'Due'}</span><input type="date" required className={`${field} text-left`} value={day} onChange={(x) => setDay(x.target.value)} /></label>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <label className="min-w-0"><span className={label}>{kind === 'Event' ? 'Starts' : 'Time'}</span><input type="time" className={`${field} text-left`} value={time} onChange={(x) => start(x.target.value)} /></label>
          {kind === 'Event' && <label className="min-w-0"><span className={label}>Ends</span><input type="time" className={`${field} text-left`} value={end} disabled={!time} onChange={(x) => setEnd(x.target.value)} /></label>}
        </div>
        <p className="pt-1.5 text-[13px] text-mute">{time ? '' : 'Without a time it counts for the whole day. '}To repeat it, add that to the name, like “yoga every monday”.</p>
        {kind === 'Task' && <><Title>Priority</Title><Chips name="Priority" options={[['1', 'High'], ['2', 'Normal'], ['3', 'Low']] as const} value={[pri]} onChange={setPri} /></>}
        <button className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Screen>
  )
}
