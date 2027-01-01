import { addDays, diffDays, type Day } from '../lib/time'
import type { Entry, Workout as WorkoutEntry } from '../lib/types'
import { finder, type Training } from './data'
import { isLoaded, MUSCLE_IDS, type Equipment, type Exercise, type Item, type Muscle, type Session, type SetLog, type Tier, type Workout } from './types'
import { fits, TIERS } from './types'
import { minutesOf, targetFor, type Find } from './workouts'

/* ---------- logged sets ---------- */

export type Row = { set: SetLog; ex: Exercise; session: Session }
let cache: { key: unknown[]; rows: Row[] } | null = null
/** Every set of every finished session, oldest first. All numbers below come from these. */
export function rowsOf(t: Training): Row[] {
  const key = [t.sessions, t.sets, t.exercises]
  if (cache && key.every((k, i) => k === cache!.key[i])) return cache.rows
  const find = finder(t.exercises)
  const done = new Map(t.sessions.filter((s) => s.finished).map((s) => [s.id, s]))
  const rows = t.sets.flatMap((set) => {
    const session = done.get(set.session), ex = find(set.exercise)
    return session && ex ? [{ set, ex, session }] : []
  }).sort((a, b) => a.session.day.localeCompare(b.session.day) || a.set.at - b.set.at)
  cache = { key, rows }
  return rows
}
export const history = (t: Training) => t.sessions.filter((s) => s.finished)
  .sort((a, b) => b.day.localeCompare(a.day) || b.started - a.started)

const PREFIX = 'session:'
export const sessionIdOf = (e: Entry) => (e.id.startsWith(PREFIX) ? e.id.slice(PREFIX.length) : null)
/** Finished sessions as log entries, so Today and Matrix count them. They are worked out here and never stored twice. */
export function sessionEntries(t: Training): WorkoutEntry[] {
  const sums = new Map<string, { sets: number; volume: number }>()
  for (const { set, session } of rowsOf(t)) {
    const s = sums.get(session.id) ?? { sets: 0, volume: 0 }
    s.sets++
    s.volume += (set.reps ?? 0) * (set.weight ?? 0)
    sums.set(session.id, s)
  }
  return t.sessions.filter((s) => s.finished).map((s) => ({
    id: PREFIX + s.id, kind: 'workout', text: s.title, activity: s.title, created: s.finished!, day: s.day,
    minutes: Math.round(s.ms / 60000) || undefined, ...sums.get(s.id),
  }))
}

/* ---------- most trained ---------- */

export const PERIODS = { '7 days': 7, '30 days': 30, '90 days': 90, 'All time': 0 } as const
export type Period = keyof typeof PERIODS
const zero = () => Object.fromEntries(MUSCLE_IDS.map((m) => [m, 0])) as Record<Muscle, number>
/** A set is 1 for each main muscle and half for each helper. Stretches don't count. */
function addSets(into: Record<Muscle, number>, e: Exercise, n = 1) {
  if (e.kind === 'mobility') return
  for (const m of e.primary) into[m] += n
  for (const m of e.secondary) into[m] += n / 2
}
/** Sets per muscle per week. Longer periods are averaged over the weeks since the first workout. */
export function weeklySets(t: Training, today: Day, period: Period) {
  const all = rowsOf(t).filter((r) => r.session.day <= today)
  const out = zero()
  if (!all.length) return out
  const since = diffDays(today, all[0].session.day) + 1
  const days = Math.max(7, Math.min(PERIODS[period] || since, since))
  const from = addDays(today, 1 - (PERIODS[period] || since))
  for (const r of all) if (r.session.day >= from) addSets(out, r.ex)
  for (const m of MUSCLE_IDS) out[m] = Math.round((out[m] * 7 / days) * 10) / 10
  return out
}
export const musclesOf = (items: Item[], find: Find) => {
  const out = zero()
  for (const i of items) { const e = find(i.ex); if (e) addSets(out, e, i.sets) }
  return out
}
/** The muscles a workout is mostly about, biggest first. */
export const topMuscles = (items: Item[], find: Find, n = 4) => {
  const sets = musclesOf(items, find)
  return MUSCLE_IDS.filter((m) => sets[m] >= 1).sort((a, b) => sets[b] - sets[a]).slice(0, n)
}

/* ---------- strongest ---------- */

export const NEEDED = 3
const RECENT = 90
export const DEFAULT_WEIGHT = 75

const oneRep = (weight: number, reps: number) => weight * (1 + Math.min(reps, 15) / 30)
/**
 * 0 to 100 for one set. Weights are compared with body weight, using the lift's own standard.
 * Without weights it is the exercise's difficulty, moved up to 1.6 levels by how many reps or seconds.
 */
export function setScore(e: Exercise, s: Pick<SetLog, 'reps' | 'seconds' | 'weight'>, body: number): number | null {
  const amount = e.unit === 'seconds' ? s.seconds : s.reps
  if (!amount || !e.level || e.kind !== 'strength') return null
  if (e.standard) return s.weight ? Math.min(100, Math.round((100 * oneRep(s.weight, amount)) / (e.standard * body))) : null
  const share = amount / (e.unit === 'seconds' ? 30 : 10)
  const extra = Math.max(-2, Math.min(2, Math.log2(share))) * 0.8 + ((s.weight ?? 0) / body) * 3
  return Math.max(1, Math.min(100, Math.round(10 * (e.level + extra) - 5)))
}

export type Strength = {
  sessions: number; last?: Day
  /** Missing until there are enough sessions. */
  score?: number
  /** Change against the weeks before the last 30 days. */
  trend?: number
  best: { ex: Exercise; set: SetLog; score: number }[]
  points: { day: Day; score: number }[]
}
export function strength(t: Training, today: Day, body = DEFAULT_WEIGHT): Record<Muscle, Strength> {
  const out = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { sessions: 0, best: [], points: [] }])) as unknown as Record<Muscle, Strength>
  const seen = new Set<string>()
  const recent = addDays(today, -RECENT), month = addDays(today, -30)
  const top = Object.fromEntries(MUSCLE_IDS.map((m) => [m, { now: 0, before: 0 }])) as Record<Muscle, { now: number; before: number }>
  for (const { set, ex, session } of rowsOf(t)) {
    if (session.day > today || ex.kind === 'mobility') continue
    for (const m of [...ex.primary, ...ex.secondary]) out[m].last = session.day
    const score = setScore(ex, set, body)
    if (score === null || session.day <= recent) continue
    for (const m of ex.primary) {
      const s = out[m], key = `${session.id} ${m}`
      if (!seen.has(key)) { seen.add(key); s.sessions++ }
      const k = session.day > month ? 'now' : 'before'
      top[m][k] = Math.max(top[m][k], score)
      const b = s.best.find((x) => x.ex.id === ex.id)
      if (!b) s.best.push({ ex, set, score })
      else if (score > b.score) Object.assign(b, { set, score })
      const p = s.points.at(-1)
      if (p?.day === session.day) p.score = Math.max(p.score, score)
      else s.points.push({ day: session.day, score })
    }
  }
  for (const m of MUSCLE_IDS) {
    const s = out[m]
    s.best.sort((a, b) => b.score - a.score)
    if (s.sessions < NEEDED) continue
    s.score = s.best[0].score
    if (top[m].now && top[m].before) s.trend = top[m].now - top[m].before
  }
  return out
}

/* ---------- exercise history ---------- */

export const amountOf = (e: Exercise, s: SetLog) => (e.unit === 'seconds' ? s.seconds : s.reps) ?? 0
/** Heavier wins, then more reps or seconds. */
export const better = (e: Exercise, a: SetLog, b: SetLog) => ((a.weight ?? 0) - (b.weight ?? 0) || amountOf(e, a) - amountOf(e, b)) > 0
export const setLabel = (e: Exercise, s: SetLog) =>
  `${amountOf(e, s)}${e.unit === 'seconds' ? ' s' : amountOf(e, s) === 1 ? ' rep' : ' reps'}${s.weight ? ` at ${s.weight} kg` : ''}`

export function records(t: Training) {
  const best = new Map<string, Row>()
  for (const r of rowsOf(t)) {
    if (!r.ex.level || !amountOf(r.ex, r.set)) continue
    const b = best.get(r.ex.id)
    if (!b || better(r.ex, r.set, b.set)) best.set(r.ex.id, r)
  }
  return [...best.values()].sort((a, b) => b.session.day.localeCompare(a.session.day))
}
/** The sets of the latest finished session with this exercise. */
export function lastTime(t: Training, id: string): Row[] {
  const rows = rowsOf(t).filter((r) => r.ex.id === id)
  const last = rows.at(-1)
  return last ? rows.filter((r) => r.session.id === last.session.id) : []
}

/* ---------- progression ---------- */

const LIMIT = (e: Exercise) => (e.unit === 'seconds' ? 60 : isLoaded(e) ? 12 : 20)
const STEP = (e: Exercise) => (isLoaded(e) && e.equipment.includes('dumbbells') ? 2 : isLoaded(e) ? 2.5 : 0)
export type Next = { ex: Exercise; target: number; weight?: number }
/**
 * What to aim for next time. More reps or seconds first; at the top of the range, more weight or
 * the harder version. `allow` says which harder versions may be used; leave it out to stay with this one.
 */
export function progress(t: Training, e: Exercise, tier: Tier, find: Find, allow?: (e: Exercise) => boolean, goal?: Parameters<typeof targetFor>[2], depth = 0): Next {
  const base = targetFor(e, tier, goal)
  const last = lastTime(t, e.id)
  if (!last.length || e.kind === 'mobility') return { ex: e, target: base }
  const top = last.reduce((a, b) => (better(e, b.set, a.set) ? b : a)).set
  const weight = top.weight
  const work = last.filter((r) => (r.set.weight ?? 0) === (weight ?? 0))
  const planned = last[0].session.quick ? undefined : last[0].session.items[last[0].set.item]?.target
  const got = Math.min(...work.map((r) => amountOf(e, r.set)))
  const goalSet = planned ?? got
  const limit = LIMIT(e)
  const hard = work.filter((r) => r.set.effort === 'hard').length * 2 > work.length
  if (got < goalSet || hard) return { ex: e, target: Math.max(1, Math.min(limit, got < goalSet ? Math.max(got, Math.round(goalSet * 0.8)) : goalSet)), weight }
  if (got < limit) return { ex: e, target: Math.min(limit, got + (e.unit === 'seconds' ? 5 : work.every((r) => r.set.effort === 'easy') ? 2 : 1)), weight }
  if (isLoaded(e)) return weight ? { ex: e, target: base, weight: weight + STEP(e) } : { ex: e, target: limit }
  const next = e.harder ? find(e.harder) : undefined
  if (next && allow?.(next) && depth < 8) return progress(t, next, tier, find, allow, goal, depth + 1)
  // Nothing harder to move to: keep adding.
  return { ex: e, target: got + (e.unit === 'seconds' ? 5 : 1), weight }
}

/* ---------- suggestion ---------- */

/** The ready or saved workout that best covers what this week is missing, without repeating yesterday's muscles. */
export function suggest(t: Training, list: Workout[], today: Day, have: readonly Equipment[], opt: { tier?: Tier; minutes?: number; muscle?: Muscle } = {}) {
  const find = finder(t.exercises)
  const week = weeklySets(t, today, '7 days')
  const fresh = zero()
  for (const r of rowsOf(t)) if (r.session.day >= addDays(today, -1) && r.session.day <= today) addSets(fresh, r.ex)
  const tier = opt.tier ?? t.profile.tier, minutes = opt.minutes ?? t.profile.minutes
  const score = (w: Workout) => {
    const sets = musclesOf(w.items, find)
    let s = 0
    for (const m of MUSCLE_IDS) {
      const n = Math.min(4, sets[m])
      s += n * Math.max(0, 1 - week[m] / 10)
      if (fresh[m] >= 3) s -= sets[m]
      if (m === opt.muscle) s += sets[m] * 4
    }
    const long = minutesOf(w.items, find)
    return s - Math.abs(TIERS.indexOf(w.tier) - TIERS.indexOf(tier)) * 6 - Math.abs(long - minutes) * 0.8
  }
  return list.filter((w) => w.items.length && w.items.every((i) => { const e = find(i.ex); return e && fits(e, have) }))
    .map((w) => ({ w, s: score(w) })).sort((a, b) => b.s - a.s)[0]?.w
}
