import { addDays, isDay, startOfWeek, weekday, WEEKDAYS, type Day } from './time'
import type { Entry } from './types'

/** A habit of your own. Each tick is an entry in the log. */
export type Habit = {
  id: string; name: string
  /** Weekdays it is meant for, 0 = Monday. */
  days: number[]
  /** Set when any day will do, as long as it's this many a week. */
  perWeek?: number
}
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
export const tickId = (habit: string, day: Day) => `habit-${habit}-${day}`

let cache: { entries: Entry[]; map: Map<string, Set<Day>> } | null = null
const NONE: ReadonlySet<Day> = new Set()
/** The days a habit was ticked. */
export function ticks(entries: Entry[], id: string): ReadonlySet<Day> {
  if (cache?.entries !== entries) {
    const map = new Map<string, Set<Day>>()
    for (const e of entries) if (e.kind === 'habit') (map.get(e.habit) ?? map.set(e.habit, new Set()).get(e.habit)!).add(e.day)
    cache = { entries, map }
  }
  return cache.map.get(id) ?? NONE
}

export const inWeek = (set: ReadonlySet<Day>, day: Day) => {
  const from = startOfWeek(day)
  return EVERY_DAY.filter((i) => set.has(addDays(from, i))).length
}
export const perWeek = (h: Habit) => h.perWeek ?? h.days.length
export const meant = (h: Habit, day: Day) => !!h.perWeek || h.days.includes(weekday(day))

/** Whether today needs it. "3 a week" only does once there are no spare days left. */
export function needed(h: Habit, set: ReadonlySet<Day>, today: Day) {
  if (!h.perWeek) return meant(h, today)
  const before = inWeek(set, today) - +set.has(today)
  return set.has(today) || h.perWeek - before >= 7 - weekday(today)
}

/** Runs count the days it was meant for, or whole weeks for "3 a week". Today or this week not being done yet breaks nothing. */
export function runs(h: Habit, set: ReadonlySet<Day>, today: Day) {
  const first = [...set].reduce((a, b) => (b < a ? b : a), today)
  let current = 0, best = 0
  const count = (hit: boolean, last: boolean) => {
    if (hit) best = Math.max(best, ++current)
    else if (!last) current = 0
  }
  if (h.perWeek) for (let w = startOfWeek(first); w <= today; w = addDays(w, 7)) count(inWeek(set, w) >= h.perWeek, w === startOfWeek(today))
  else for (let d = first; d <= today; d = addDays(d, 1)) if (meant(h, d)) count(set.has(d), d === today)
  const unit = h.perWeek ? 'week' : 'day'
  return { current, best, unit: (n: number) => (n === 1 ? unit : `${unit}s`), total: [...set].filter((d) => d <= today).length }
}

export function oftenLabel(h: Pick<Habit, 'days' | 'perWeek'>) {
  if (h.perWeek) return h.perWeek === 1 ? 'Once a week' : `${h.perWeek} times a week`
  const s = [...h.days].sort()
  return s.length === 7 ? 'Every day' : s.join() === '0,1,2,3,4' ? 'Weekdays' : s.join() === '5,6' ? 'Weekends' : s.map((d) => WEEKDAYS[d]).join(', ')
}

/** Today's habits and how many are done, for the daily goals. */
export function habitsToday(habits: Habit[], entries: Entry[], today: Day) {
  const list = habits.filter((h) => needed(h, ticks(entries, h.id), today))
  return { goal: list.length, done: list.filter((h) => ticks(entries, h.id).has(today)).length }
}

export function readHabits(data: unknown): Habit[] {
  if (!Array.isArray(data)) return []
  const seen = new Set<string>()
  return (data as Partial<Habit>[]).flatMap((h) => {
    if (!h || typeof h.id !== 'string' || !h.id || seen.has(h.id) || typeof h.name !== 'string' || !h.name.trim()) return []
    seen.add(h.id)
    const days = Array.isArray(h.days) ? EVERY_DAY.filter((d) => h.days!.includes(d)) : []
    const n = Number.isInteger(h.perWeek) && h.perWeek! > 0 && h.perWeek! <= 7 ? { perWeek: h.perWeek } : {}
    return [{ id: h.id, name: h.name.trim().slice(0, 40), days: days.length ? days : EVERY_DAY, ...n }]
  })
}
export const isTick = (e: Record<string, unknown>) => typeof e.habit === 'string' && !!e.habit && typeof e.title === 'string' && isDay(e.day)
