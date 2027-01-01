import { series, statsFor } from './stats'
import { addDays, diffDays, isDay, shortDate, type Day } from './time'
import type { Entry } from './types'

/** `start` is the weight when the goal was set, `pace` in kg a week. */
export type WeightGoal = { target: number; start: number; from: Day; pace: number }
export const PACES = [0.25, 0.5, 0.75] as const
export const LIMITS = { min: 40, max: 250 }

export const WINDOW = 28
const MIN_READINGS = 4, MIN_SPAN = 10
/** Roughly the energy in a kilo of body weight. */
const KCAL_PER_KG = 7700
const FLOOR = 1500, MIN_FOOD_DAYS = 10, WHOLE_DAY = 800

export type Trend = { perWeek: number; now: number }
/** A straight line through the last four weeks, so one heavy day doesn't matter. */
export function weightTrend(entries: Entry[], today: Day): Trend | null {
  const list = series(entries, 'weight').filter((w) => w.day > addDays(today, -WINDOW) && w.day <= today)
  if (list.length < MIN_READINGS || diffDays(list.at(-1)!.day, list[0].day) < MIN_SPAN) return null
  const x = list.map((w) => diffDays(w.day, today))
  const mx = x.reduce((a, b) => a + b, 0) / x.length
  const my = list.reduce((a, w) => a + w.value, 0) / list.length
  const slope = list.reduce((a, w, i) => a + (x[i] - mx) * (w.value - my), 0) / x.reduce((a, v) => a + (v - mx) ** 2, 0)
  return { perWeek: slope * 7, now: my - slope * mx }
}

export type Progress = {
  current: number; left: number; done: number; total: number; share: number; reached: boolean
  trend: Trend | null
  /** holding: hardly any change. away: the wrong way. */
  state: 'early' | 'moving' | 'holding' | 'away' | 'reached'
  /** When it's reached at the speed of the last four weeks. */
  eta?: Day
  /** When it's reached at the chosen pace. */
  planned: Day
}
export function progressOf(goal: WeightGoal, entries: Entry[], today: Day): Progress {
  const current = series(entries, 'weight').filter((w) => w.day <= today).at(-1)?.value ?? goal.start
  const way = Math.sign(goal.target - goal.start) || 1
  const total = Math.abs(goal.target - goal.start)
  const left = Math.max(0, (goal.target - current) * way)
  const done = Math.max(0, (current - goal.start) * way)
  const reached = left < 0.05
  const trend = weightTrend(entries, today)
  const speed = trend ? trend.perWeek * way : 0
  const state = reached ? 'reached' : !trend ? 'early' : Math.abs(speed) < 0.05 ? 'holding' : speed < 0 ? 'away' : 'moving'
  const days = state === 'moving' ? Math.ceil((Math.max(0.05, (goal.target - trend!.now) * way) / speed) * 7) : 0
  return {
    current, left, done, total, share: reached ? 1 : total ? Math.min(1, done / total) : 1, reached, trend, state,
    eta: days && days < 730 ? addDays(today, days) : undefined,
    planned: addDays(today, Math.ceil((left / goal.pace) * 7)),
  }
}

export type Advice = { kcal: number; holds: number; days: number; floor: boolean } | { missing: 'weight' | 'food'; days: number }
/** Worked out from what was eaten and what the scale did. It needs both, so it never guesses from a formula. */
export function adviceOf(goal: WeightGoal, entries: Entry[], today: Day): Advice {
  const eaten = Array.from({ length: WINDOW - 1 }, (_, i) => statsFor(entries, addDays(today, -1 - i)).macros.kcal).filter((k) => k >= WHOLE_DAY)
  const trend = weightTrend(entries, today)
  if (!trend) return { missing: 'weight', days: eaten.length }
  if (eaten.length < MIN_FOOD_DAYS) return { missing: 'food', days: eaten.length }
  const holds = eaten.reduce((a, b) => a + b, 0) / eaten.length - (trend.perWeek * KCAL_PER_KG) / 7
  const way = progressOf(goal, entries, today).reached ? 0 : Math.sign(goal.target - goal.start)
  const want = holds + (way * goal.pace * KCAL_PER_KG) / 7
  const round = (n: number) => Math.round(n / 50) * 50
  return { kcal: Math.max(FLOOR, round(want)), holds: round(holds), days: eaten.length, floor: want < FLOOR }
}
export const FOOD_DAYS = MIN_FOOD_DAYS

export function readWeightGoal(d: unknown): WeightGoal | null {
  const g = d as WeightGoal
  const ok = (n: unknown) => typeof n === 'number' && n >= 20 && n <= 400
  return typeof d === 'object' && d && ok(g.target) && ok(g.start) && isDay(g.from) && (PACES as readonly number[]).includes(g.pace)
    ? { target: g.target, start: g.start, from: g.from, pace: g.pace } : null
}

export const dateLabel = (d: Day, today: Day) => `${shortDate(d)}${d.slice(0, 4) === today.slice(0, 4) ? '' : ` ${d.slice(0, 4)}`}`
export const outlook = (p: Progress, today: Day) =>
  p.state === 'reached' ? 'Goal reached' : p.eta ? `Around ${dateLabel(p.eta, today)}` : p.state === 'moving' ? 'More than 2 years away at this speed'
    : p.state === 'holding' ? 'Your weight is steady now' : p.state === 'away' ? 'Moving the other way now' : 'No trend yet'
