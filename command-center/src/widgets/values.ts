import { series, statsFor, streaks, type DayStats } from '../lib/stats'
import { perWeek, runs, ticks, type Habit } from '../lib/habits'
import { outlook, progressOf, type WeightGoal } from '../lib/weight'
import { addDays, relDay, shortDate, startOfWeek, type Day } from '../lib/time'
import { METRICS, type Entry, type MetricName, type Targets } from '../lib/types'
import { finder, type Training } from '../training/data'
import { bodyWeight, weekStreak } from '../training/day'
import { amountOf, better, records, rowsOf, setLabel, strength, weeklySets } from '../training/stats'
import { isLoaded, MUSCLE_IDS, MUSCLES, type Muscle } from '../training/types'
import type { Route } from '../training/ui'
import { def, periodLabel, type StatId, type Widget } from './model'

export type Data = { entries: Entry[]; targets: Targets; today: Day; t: Training; habits: Habit[]; weightGoal: WeightGoal | null; rest?: number }
export type Point = { label: string; value: number }
export type Value = {
  title: string
  /** Missing when nothing is logged that it could show. */
  value?: number
  text: string
  unit: string
  /** Small line at the top right. */
  aside?: string
  note?: string
  goal?: number
  /** Set when the goal comes from Settings or from the widget, not from a default. */
  ownGoal?: boolean
  points?: Point[]; line?: boolean
  go: { tab: number } | { route: Route }
}

/* Widgets on one page ask the same questions, so the last answers are kept. */
const once = <A extends unknown[], R>(f: (...a: A) => R) => {
  let last: { a: A; r: R } | undefined
  return (...a: A): R => (last && last.a.every((x, i) => Object.is(x, a[i])) ? last.r : (last = { a, r: f(...a) }).r)
}
const strengthOf = once((t: Training, today: Day, entries: Entry[]) => strength(t, today, bodyWeight(entries)))
const rowsOnce = once((t: Training) => rowsOf(t))
const recordsOnce = once((t: Training) => records(t))

const num = (v: number, digits = 0) => v.toLocaleString('en-GB', { maximumFractionDigits: digits })
const FOOD: Partial<Record<StatId, (d: DayStats) => number>> = {
  kcal: (d) => d.macros.kcal, protein: (d) => d.macros.p, carbs: (d) => d.macros.c, fat: (d) => d.macros.f, water: (d) => d.water / 1000,
}
const TARGET: Partial<Record<StatId, (t: Targets) => number>> = {
  kcal: (t) => t.kcal, protein: (t) => t.p, carbs: (t) => t.c, fat: (t) => t.f, water: (t) => t.water / 1000,
}

export function valueOf(w: Widget, { entries, targets, today, t, habits, weightGoal, rest }: Data): Value {
  const s = w.stat!, d = def(s), p = w.period ?? 'week'
  const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
  const dayName = (x: Day) => relDay(x, today)
  const base = { title: w.title || d.label, unit: d.unit, text: '', aside: w.period && periodLabel(s, p) }

  if (d.sort === 'daily') {
    const at = (x: Day) => FOOD[s]!(statsFor(entries, x))
    const digits = s === 'water' ? 2 : 0
    // Days without food or water aren't counted as zero.
    const logged = days(p === 'month' ? 30 : 7).map(at).filter((v) => v > 0)
    const value = p === 'day' ? at(today) : logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : undefined
    return {
      ...base, value, text: value === undefined ? '' : num(value, digits), goal: w.goal ?? TARGET[s]!(targets), ownGoal: true,
      points: days(p === 'month' ? 30 : 7).map((x) => ({ label: dayName(x), value: at(x) })), go: { tab: 1 },
    }
  }

  const habit = habits.find((h) => h.id === w.habit) ?? habits[0]
  const noHabit = { ...base, aside: undefined, note: 'Tap to add a habit', go: { route: { name: 'editHabit' } } } as const
  if (s === 'habitDays' && !habit) return noHabit
  if (d.sort === 'total') {
    const perDay = new Map<Day, number>()
    if (s === 'habitDays') for (const x of ticks(entries, habit.id)) perDay.set(x, 1)
    if (s === 'sets' || s === 'muscleSets') for (const { ex, session } of rowsOnce(t)) {
      const n = ex.kind === 'mobility' ? 0 : s === 'sets' ? 1 : ex.primary.includes(w.muscle!) ? 1 : ex.secondary.includes(w.muscle!) ? 0.5 : 0
      perDay.set(session.day, (perDay.get(session.day) ?? 0) + n)
    }
    const at = (x: Day) => {
      const q = statsFor(entries, x)
      return s === 'workouts' ? q.workouts : s === 'minutes' ? q.minutes : s === 'volume' ? q.volume : s === 'tasks' ? q.tasksDone : s === 'focus' ? q.focus : perDay.get(x) ?? 0
    }
    const sum = (from: Day, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i)).reduce((a, x) => a + (x > today ? 0 : at(x)), 0)
    const week = startOfWeek(today)
    const value = p === 'day' ? at(today) : p === 'week' ? sum(week, 7) : sum(addDays(today, -29), 30)
    const scale = p === 'day' ? 1 / 7 : p === 'week' ? 1 : 30 / 7
    const own = w.goal ?? (s === 'habitDays' ? (p === 'day' ? 1 : Math.round(perWeek(habit) * scale)) : s === 'workouts' && p === 'week' ? targets.sessions : undefined)
    const points = p === 'week'
      ? Array.from({ length: 8 }, (_, i) => addDays(week, (i - 7) * 7)).map((x, i) => ({ label: i === 7 ? 'This week' : `Week of ${shortDate(x)}`, value: sum(x, 7) }))
      : days(p === 'day' ? 7 : 30).map((x) => ({ label: dayName(x), value: at(x) }))
    const muscle = s === 'muscleSets' ? w.muscle! : undefined
    return {
      ...base, title: w.title || (muscle ? MUSCLES[muscle] : s === 'habitDays' ? habit.name : d.label), value, text: num(value, 1), goal: own ?? Math.max(1, Math.round(d.goal! * scale)), ownGoal: !!own, points,
      unit: value === 1 && d.unit.endsWith('s') ? d.unit.slice(0, -1) : d.unit,
      go: s === 'habitDays' ? { route: { name: 'habit', id: habit.id } } : muscle ? { route: { name: 'muscle', muscle } } : s === 'focus' ? { route: { name: 'focus' } } : s === 'tasks' ? { tab: 3 } : s === 'workouts' ? { tab: 3 } : { route: { name: 'progress' } },
    }
  }

  const body = { route: { name: 'body' } } as const
  const toMuscle = (muscle: Muscle) => ({ route: { name: 'muscle', muscle } }) as const
  switch (s) {
    case 'kcalLeft': {
      const left = Math.round(targets.kcal - statsFor(entries, today).macros.kcal)
      return { ...base, aside: 'Today', value: left, text: num(Math.abs(left)), unit: left < 0 ? 'kcal over' : 'kcal', note: `of ${num(targets.kcal)}`, go: { tab: 1 } }
    }
    case 'mostTrained': case 'leastTrained': {
      const sets = weeklySets(t, today, p === 'week' ? '7 days' : p === 'month' ? '30 days' : 'All time')
      const any = MUSCLE_IDS.some((m) => sets[m] > 0)
      const last = (m: Muscle) => strengthOf(t, today, entries)[m].last ?? ''
      const m = [...MUSCLE_IDS].sort((a, b) => (s === 'mostTrained' ? sets[b] - sets[a] : sets[a] - sets[b] || last(a).localeCompare(last(b))))[0]
      if (!any) return { ...base, go: body }
      return { ...base, value: sets[m], text: MUSCLES[m], unit: `${num(sets[m], 1)} ${sets[m] === 1 ? 'set' : 'sets'}${p === 'week' ? '' : ' a week'}`, go: toMuscle(m) }
    }
    case 'strongest': {
      const str = strengthOf(t, today, entries)
      const m = MUSCLE_IDS.filter((x) => str[x].score !== undefined).sort((a, b) => str[b].score! - str[a].score!)[0]
      if (!m) return { ...base, note: 'A muscle needs 3 sessions', go: body }
      return { ...base, aside: 'Estimate', value: str[m].score, text: MUSCLES[m], unit: `${str[m].score} of 100`, go: toMuscle(m) }
    }
    case 'muscleScore': {
      const x = strengthOf(t, today, entries)[w.muscle!]
      return {
        ...base, title: w.title || MUSCLES[w.muscle!], aside: 'Estimate', value: x.score, text: String(x.score ?? ''), goal: w.goal ?? 100, ownGoal: !!w.goal, line: true,
        unit: w.goal ? '' : d.unit, note: x.score === undefined ? `${x.sessions} of 3 sessions` : undefined,
        points: x.score === undefined ? [] : x.points.slice(-12).map((q) => ({ label: dayName(q.day), value: q.score })), go: toMuscle(w.muscle!),
      }
    }
    case 'exercise': {
      const ex = finder(t.exercises)(w.exercise!)
      if (!ex) return { ...base, go: { route: { name: 'progress' } } }
      const rows = rowsOnce(t).filter((r) => r.ex.id === ex.id)
      const best = rows.reduce<(typeof rows)[number] | undefined>((a, b) => (!a || better(ex, b.set, a.set) ? b : a), undefined)
      const heavy = isLoaded(ex)
      const perDay = new Map<Day, number>()
      for (const r of rows) perDay.set(r.session.day, Math.max(perDay.get(r.session.day) ?? 0, heavy ? r.set.weight ?? 0 : amountOf(ex, r.set)))
      return {
        ...base, title: w.title || ex.name, value: best && 1, text: best ? setLabel(ex, best.set) : '', unit: best ? `best, ${dayName(best.session.day).replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase())}` : '', line: true,
        points: [...perDay].sort().slice(-12).map(([day, value]) => ({ label: dayName(day), value })), go: { route: { name: 'exercise', id: ex.id } },
      }
    }
    case 'record': {
      const r = [...recordsOnce(t)].sort((a, b) => b.session.day.localeCompare(a.session.day) || b.set.at - a.set.at)[0]
      if (!r) return { ...base, go: { route: { name: 'progress' } } }
      return { ...base, aside: dayName(r.session.day), value: 1, text: setLabel(r.ex, r.set), unit: r.ex.name, go: { route: { name: 'exercise', id: r.ex.id } } }
    }
    case 'habitStreak': {
      if (!habit) return noHabit
      const r = runs(habit, ticks(entries, habit.id), today)
      return { ...base, title: w.title || habit.name, value: r.current, text: String(r.current), unit: `${r.unit(r.current)} in a row`, go: { route: { name: 'habit', id: habit.id } } }
    }
    case 'weightGoal': {
      const go = { route: { name: 'weightGoal' } } as const
      if (!weightGoal) return { ...base, note: 'Tap to set a goal', go }
      const g = progressOf(weightGoal, entries, today)
      const number = w.look === 'number'
      return {
        ...base, aside: `Goal ${num(weightGoal.target, 1)} kg`, value: number ? g.left : Math.min(g.done, g.total), text: num(number ? g.left : g.done, 1), unit: number ? 'kg to go' : 'kg',
        goal: Math.round(g.total * 10) / 10 || 0.1, ownGoal: true, note: number || w.look === 'bar' ? outlook(g, today) : undefined, go,
      }
    }
    case 'weekStreak': case 'dayStreak': {
      const n = s === 'weekStreak' ? weekStreak(entries, today) : streaks(entries, today, rest).current
      return { ...base, value: n, text: String(n), unit: `${n === 1 ? d.unit.slice(0, -1) : d.unit} in a row`, go: { tab: s === 'weekStreak' ? 4 : 3 } }
    }
    default: {
      const metric = s as MetricName
      const list = series(entries, metric)
      const last = list.at(-1)
      const from = last && list.find((x) => x.day >= addDays(last.day, -30))
      const diff = last && from && from !== last ? last.value - from.value : 0
      const digits = METRICS[metric].digits
      return {
        ...base, aside: last && dayName(last.day), value: last?.value, text: last ? num(last.value, digits) : '', goal: w.goal ?? d.goal, ownGoal: !!w.goal, line: true,
        note: last ? (Math.abs(diff) >= 10 ** -digits / 2 ? `${diff > 0 ? '+' : '−'}${num(Math.abs(diff), digits)} in 30 days` : undefined) : `Type “${EXAMPLE[s]}”`,
        points: list.slice(-14).map((x) => ({ label: dayName(x.day), value: x.value })), go: s === 'mood' || s === 'energy' ? { route: { name: 'mood' } } : { tab: 0 },
      }
    }
  }
}
export const EXAMPLE: Partial<Record<StatId, string>> = { weight: 'weight 78kg', bodyfat: 'body fat 15%', steps: '8000 steps', rhr: 'rhr 55', hrv: 'hrv 70', mood: 'mood 4', energy: 'energy 3' }

