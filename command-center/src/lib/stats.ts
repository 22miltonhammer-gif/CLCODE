import { sumMacros } from './parse'
import { dueDay, occurrence, repeats } from './repeat'
import { addDays, dayOf, startOfWeek, toEpoch, weekday, type Day } from './time'
import type { Entry, Food, Macros, Metric, MetricName, Task, Targets } from './types'

export type DayStats = {
  macros: Macros; meals: number; workouts: number; minutes: number; volume: number
  tasksDone: number; metrics: number; water: number; focus: number; any: boolean
}
const EMPTY: DayStats = {
  macros: { kcal: 0, p: 0, c: 0, f: 0 }, meals: 0, workouts: 0, minutes: 0, volume: 0, tasksDone: 0, metrics: 0, water: 0, focus: 0, any: false,
}

let cache: { entries: Entry[]; days: Map<Day, DayStats> } | null = null
/** One pass over the log, reused until it changes. */
function index(entries: Entry[]) {
  if (cache?.entries === entries) return cache.days
  const days = new Map<Day, DayStats>()
  const at = (d: Day) => {
    let s = days.get(d)
    if (!s) days.set(d, (s = { ...EMPTY }))
    s.any = true
    return s
  }
  for (const e of entries) {
    if (e.kind === 'food') {
      const s = at(e.day)
      s.macros = sumMacros([s.macros, ...e.items])
      s.meals++
      for (const i of e.items) s.water += i.water ?? 0
    } else if (e.kind === 'workout') {
      const s = at(e.day)
      s.workouts++
      s.minutes += e.minutes ?? 0
      s.volume += e.volume ?? (e.sets ?? 1) * (e.reps ?? 0) * (e.load ?? 0)
    } else if (e.kind === 'metric') {
      const s = at(e.day)
      s.metrics++
      if (e.metric === 'water') s.water += e.value
      if (e.metric === 'focus') s.focus += e.value
    }
    else if (e.kind === 'note' || e.kind === 'habit') at(e.day)
    else if (e.kind === 'task' && e.doneAt) at(dayOf(e.doneAt)).tasksDone++
  }
  cache = { entries, days }
  return days
}
export const statsFor = (entries: Entry[], day: Day) => index(entries).get(day) ?? EMPTY
export const loggedDays = (entries: Entry[]) => index(entries)

/**
 * Consecutive logged days. Today only counts once something is logged, and doesn't break the run before that.
 * `rest` is how many days a calendar week may be missed without ending a run. Missed days never add to it.
 */
export function streaks(entries: Entry[], today: Day, rest = 0) {
  const days = index(entries)
  const first = [...days.keys()].reduce((a, b) => (b < a ? b : a), today)
  let best = 0, run = 0, missed = 0
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (weekday(d) === 0) missed = 0
    if (days.has(d)) best = Math.max(best, ++run)
    else if (d !== today && run && ++missed > rest) run = 0
  }
  return { current: run, best }
}

/** Oldest first, ending with the current week. */
export function weeks(entries: Entry[], today: Day, n: number) {
  const first = addDays(startOfWeek(today), -7 * (n - 1))
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(first, i * 7)
    const days = Array.from({ length: 7 }, (_, j) => statsFor(entries, addDays(start, j)))
    const total = (f: (d: DayStats) => number) => days.reduce((a, d) => a + f(d), 0)
    return {
      start, logged: total((d) => +d.any), minutes: total((d) => d.minutes),
      volume: total((d) => d.volume), sessions: total((d) => d.workouts), tasks: total((d) => d.tasksDone),
    }
  })
}

/** Tasks to show today: open ones that are due or undated, by priority, then today's finished ones. */
export function queue(entries: Entry[], today: Day) {
  const tasks = entries.filter((e): e is Task => e.kind === 'task')
  const open = tasks.filter((t) => !t.doneAt && (!t.hasDue || t.day <= today))
    .map((t) => (repeats(t) ? occurrence(t, dueDay(t, today)) : t))
    .sort((a, b) => a.pri - b.pri || +b.hasDue - +a.hasDue || a.created - b.created)
  const done = tasks.filter((t) => t.doneAt && dayOf(t.doneAt) === today).sort((a, b) => b.doneAt! - a.doneAt!)
  return { open, done }
}

export const mealsOn = (entries: Entry[], day: Day) =>
  entries.filter((e): e is Food => e.kind === 'food' && e.day === day)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.created - b.created)

/** Latest reading per day, oldest first. */
export function series(entries: Entry[], metric: MetricName) {
  const byDay = new Map<Day, Metric>()
  for (const e of entries) {
    if (e.kind !== 'metric' || e.metric !== metric) continue
    const seen = byDay.get(e.day)
    if (!seen || seen.created <= e.created) byDay.set(e.day, e)
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
}

/** Current run and total for one habit. Today not being done yet doesn't end the run. */
export function habit(entries: Entry[], today: Day, test: (d: DayStats) => boolean) {
  let total = 0
  for (const [d, s] of index(entries)) if (d <= today && test(s)) total++
  const hit = (d: Day) => test(statsFor(entries, d))
  let run = 0
  for (let d = hit(today) ? today : addDays(today, -1); hit(d); d = addDays(d, -1)) run++
  return { total, run }
}

/** The daily goals. Training counts on rest days once the week's sessions are done. */
export function goals(entries: Entry[], today: Day, t: Targets, habits = { goal: 0, done: 0 }) {
  const s = statsFor(entries, today)
  const q = queue(entries, today)
  const sessions = weeks(entries, today, 1)[0].sessions
  const part = (label: string, have: number, goal: number) => {
    const share = goal > 0 ? Math.max(0, Math.min(1, have / goal)) : 1
    return { label, share, done: share >= 1 }
  }
  return [
    part('Water', s.water, t.water),
    part('Protein', s.macros.p, t.p),
    part('Training', s.workouts > 0 || sessions >= t.sessions ? 1 : 0, 1),
    part('Tasks', q.done.length, q.done.length + q.open.length || 1),
    // Only for those who keep habits, on days that need one.
    ...(habits.goal ? [part('Habits', habits.done, habits.goal)] : []),
  ]
}

/** Things logged today, of any kind and for any date. */
export function logsToday(entries: Entry[], today: Day) {
  const from = toEpoch(today, '00:00')
  const to = toEpoch(addDays(today, 1), '00:00')
  return entries.filter((e) => e.created >= from && e.created < to).length
}

/**
 * How far the day is, 0 to 100. The goals weigh the same, and every log closes 5% of
 * whatever is left, so anything logged counts. 100 only when all goals are done.
 */
export function dayPercent(list: { share: number; done: boolean }[], logs: number) {
  if (list.every((g) => g.done)) return 100
  const left = 1 - list.reduce((a, g) => a + g.share, 0) / list.length
  const pct = (1 - left * 0.95 ** logs) * 100
  return pct > 0 ? Math.min(99, Math.max(1, Math.round(pct))) : 0
}
