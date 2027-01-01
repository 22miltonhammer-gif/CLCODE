import { addDays, MONTHS, WEEKDAYS, type Day } from './time'
import type { Event, Repeat, Task } from './types'

/* Writes a plan the way it could have been typed, for plans made or moved with the mouse. */

const date = (d: Day) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1].toLowerCase()} ${d.slice(0, 4)}`
const rule = ({ every: n, unit, days }: Repeat) => unit === 'week'
  ? `every ${n > 1 ? `${n} weeks on ` : ''}${days!.map((d) => WEEKDAYS[d].toLowerCase()).join(', ')}` : `every ${n > 1 ? `${n} ${unit}s` : unit}`

export function lineOf(e: Pick<Event, 'kind' | 'title' | 'day' | 'time' | 'end' | 'deadline' | 'repeat'> | Pick<Task, 'kind' | 'title' | 'day' | 'time' | 'pri' | 'repeat'>) {
  const at = e.time ? ` at ${e.time}${e.kind === 'event' && e.end ? `-${e.end}` : ''}` : ''
  const often = e.repeat ? ` ${rule(e.repeat)}` : ''
  if (e.kind === 'task') return `todo ${e.title}${often} by ${date(e.day)}${at}${e.pri === 2 ? '' : ` p${e.pri}`}`
  return `event ${e.deadline ? 'deadline ' : ''}${e.title}${often} on ${date(e.day)}${at}`
}

export const minutesOf = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3)
export const timeOf = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const DAY = 24 * 60

/** The same plan on another day or at another time, as long as it was. */
export function movedTo<T extends Event | Task>(e: T, day: Day, time = e.time): T {
  const next = { ...e, day, time }
  if (e.kind === 'event' && e.end && e.time && time) {
    const long = (minutesOf(e.end) - minutesOf(e.time) + DAY) % DAY
    ;(next as Event).end = timeOf((minutesOf(time) + long) % DAY)
  }
  return { ...next, text: lineOf(next as Event) }
}
export const resized = (e: Event, end: string): Event => ({ ...e, end, text: lineOf({ ...e, end }) })

/* ---------- calendar ---------- */

export type Placed<T> = { item: T; from: number; to: number; lane: number; lanes: number }
/** Puts what overlaps side by side. Times are minutes of the day; `shortest` is the least that is still readable. */
export function place<T extends { time?: string; end?: string; kind: string }>(list: T[], shortest = 30): Placed<T>[] {
  const out: Placed<T>[] = []
  let group: Placed<T>[] = [], until = 0
  const close = () => { const lanes = Math.max(0, ...group.map((p) => p.lane)) + 1; group.forEach((p) => { p.lanes = lanes }); group = [] }
  for (const item of list.filter((x) => x.time).sort((a, b) => a.time!.localeCompare(b.time!))) {
    const from = Math.min(minutesOf(item.time!), DAY - shortest)
    const end = item.end ? minutesOf(item.end) : minutesOf(item.time!) + (item.kind === 'task' ? 30 : 60)
    // Ending "before" it starts means after midnight: it fills the rest of this day.
    const to = Math.min(DAY, Math.max(from + shortest, item.end && end <= minutesOf(item.time!) ? DAY : end))
    if (from >= until) close()
    const busy = new Set(group.filter((p) => p.to > from).map((p) => p.lane))
    let lane = 0
    while (busy.has(lane)) lane++
    const p = { item, from, to, lane, lanes: 1 }
    group.push(p)
    out.push(p)
    until = Math.max(group.length > 1 ? until : 0, to)
  }
  close()
  return out
}

/** The six weeks that show a whole month. */
export const monthDays = (first: Day, start: Day) => Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => ({ day: d, inside: d.slice(0, 7) === first.slice(0, 7) }))
