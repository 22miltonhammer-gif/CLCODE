import { addDays, type Day } from '../lib/time'
import { finder, isPlanDay, type Training } from './data'
import { progress, rowsOf, suggest } from './stats'
import { fits, isLoaded, MUSCLES, type Exercise, type Item, type Muscle, type PlanDay, type Prefs, type Tier, type Workout } from './types'
import { minutesOf, seconds, type Find } from './workouts'

/** Weekdays that leave room to recover. 0 is Monday. */
export const WEEK: Record<number, number[]> = {
  1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6],
}
type Kind = { title: string; slots: Muscle[]; why: string; easy?: boolean }
const KINDS: Record<string, Kind> = {
  fullA: { title: 'Full body A', slots: ['quads', 'chest', 'lats', 'hams', 'abs', 'delts', 'biceps', 'calves'], why: 'Works everything once' },
  fullB: { title: 'Full body B', slots: ['glutes', 'upper', 'delts', 'quads', 'obliques', 'triceps', 'lower', 'forearms'], why: 'Covers the same areas from other angles' },
  push: { title: 'Push', slots: ['chest', 'delts', 'triceps', 'chest', 'abs', 'delts'], why: 'Chest, shoulders and triceps together' },
  pull: { title: 'Pull', slots: ['lats', 'upper', 'biceps', 'rear', 'lower', 'forearms'], why: 'Back and biceps, while yesterday’s pushing muscles rest' },
  legs: { title: 'Legs', slots: ['quads', 'hams', 'glutes', 'calves', 'obliques', 'quads'], why: 'Legs and glutes, while your upper body rests' },
  upper: { title: 'Upper body', slots: ['chest', 'lats', 'delts', 'upper', 'triceps', 'biceps'], why: 'A balanced push and pull day' },
  easy: { title: 'Easy day', slots: [], why: 'Stretching, so the hard days work better', easy: true },
}
const SPLIT: Record<number, string[]> = {
  1: ['fullA'], 2: ['fullA', 'fullB'], 3: ['fullA', 'fullB', 'fullA'], 4: ['upper', 'legs', 'upper', 'legs'],
  5: ['push', 'pull', 'legs', 'upper', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'], 7: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'easy'],
}
const WISH: Record<Tier, number> = { Beginner: 3, Intermediate: 5, Advanced: 7 }
const REST: Record<Prefs['goal'], number> = { Muscle: 60, Strength: 90, Fitness: 25, General: 45 }

/** What the person can and wants to do. Everything that builds a plan goes through this. */
export const allowed = (p: Prefs) => (e: Exercise) =>
  !e.hidden && fits(e, p.equipment) && !p.avoid.includes(e.id) && !e.strain.some((s) => p.strain.includes(s))

/** Builds one day to go with the `others`. `skip` holds exercises from the version being replaced. */
export function buildDay(t: Training, all: Exercise[], p: Prefs, index: number, others: PlanDay[], skip = new Set<string>()): PlanDay | null {
  const kind = KINDS[SPLIT[p.days][index]]
  const weekday = WEEK[p.days][index]
  const find = finder(t.exercises)
  const ok = allowed(p)
  const used = new Set(others.flatMap((d) => d.items.map((i) => i.ex)))
  // Muscles worked hard the day before or after get a rest.
  const tired = new Set(others.filter((d) => [1, 6].includes((d.weekday - weekday + 7) % 7)).flatMap((d) => hardMuscles(d.items, find)))
  const fresh = (e: Exercise) => e.kind !== 'strength' || !e.primary.some((m) => tired.has(m))
  const pool = all.filter((e) => ok(e) && fresh(e))
  const rest = REST[p.goal]
  const wish = p.muscles.filter((m) => p.days <= 3 || kind.slots.includes(m))
  const slots = kind.easy ? [] : [...wish, ...kind.slots.filter((m) => !wish.includes(m)), ...wish]
  const room = Math.max(3, Math.min(8, Math.round(p.minutes / 5)))
  const picked: Exercise[] = []
  const logged = new Set(rowsOf(t).map((r) => r.ex.id))
  // Where there are results, they say more about the right difficulty than the chosen level.
  const level = new Map<Muscle, number>()
  for (const { ex, set } of rowsOf(t)) {
    if (ex.kind !== 'strength' || !ex.level || (ex.unit === 'seconds' ? set.seconds ?? 0 : (set.reps ?? 0) * 3) < 18) continue
    for (const m of ex.primary) level.set(m, Math.max(level.get(m) ?? 0, ex.level))
  }
  const score = (e: Exercise, m: Muscle) =>
    Math.abs(e.level - (level.get(m) ?? WISH[p.tier])) + (e.primary[0] === m ? 0 : 1) + (used.has(e.id) ? 2.5 : 0) + (skip.has(e.id) ? 6 : 0)
    - (logged.has(e.id) ? 1 : 0) - (isLoaded(e) && (p.goal === 'Muscle' || p.goal === 'Strength') ? 2 : 0)
  const pick = (list: Exercise[], m: Muscle) => {
    const e = list.filter((x) => !picked.includes(x)).sort((a, b) => score(a, m) - score(b, m) || a.id.localeCompare(b.id))[0]
    if (e) picked.push(e)
  }
  if (kind.easy) for (let i = 0; i < room; i++) pick(pool.filter((e) => e.kind === 'mobility'), 'lower')
  const cardio = !kind.easy && (p.goal === 'Fitness' || (p.goal === 'General' && p.minutes >= 20))
  for (const m of slots) {
    if (picked.length >= room - (cardio ? 1 : 0)) break
    pick(pool.filter((e) => e.kind === 'strength' && e.primary.includes(m)), m)
  }
  if (cardio) pick(pool.filter((e) => e.kind === 'cardio'), 'quads')

  const items: Item[] = []
  for (const e of picked) {
    // Logged results decide the target, and whether it is time for the harder version.
    const n = progress(t, e, p.tier, find, (x) => ok(x) && fresh(x) && !picked.includes(x) && !items.some((i) => i.ex === x.id), p.goal)
    const item: Item = { ex: n.ex.id, sets: 1, target: n.target, rest: kind.easy ? 5 : rest, ...(n.weight && { weight: n.weight }) }
    if (items.some((i) => i.ex === item.ex)) continue
    if (items.length && seconds([...items, item], find) > p.minutes * 60) break
    items.push(item)
  }
  if (!items.length) return null
  const most = kind.easy ? 2 : 4
  for (let n = 2, full = false; n <= most && !full; n++) {
    for (const i of items) {
      if (find(i.ex)!.kind === 'cardio' && n > 3) continue
      i.sets++
      if (seconds(items, find) > p.minutes * 60) { i.sets--; full = true; break }
    }
  }
  const extra = wish.filter((m) => items.some((i) => find(i.ex)!.primary.includes(m)))
  return {
    weekday, title: kind.title, items,
    reason: `${kind.why}${extra.length ? `, with extra ${extra.map((m) => MUSCLES[m].toLowerCase()).join(' and ')}` : ''}.`,
  }
}

/** A week built on the phone with fixed rules. */
export function buildPlan(t: Training, all: Exercise[], p: Prefs): PlanDay[] {
  const days: PlanDay[] = []
  WEEK[p.days].forEach((_, i) => { const d = buildDay(t, all, p, i, days); if (d) days.push(d) })
  return days
}

/** Muscles a day trains hard: four main sets or more. */
function hardMuscles(items: Item[], find: Find) {
  const sets = new Map<Muscle, number>()
  for (const i of items) {
    const e = find(i.ex)
    if (e?.kind === 'strength') for (const m of e.primary) sets.set(m, (sets.get(m) ?? 0) + i.sets)
  }
  return [...sets].filter(([, n]) => n >= 4).map(([m]) => m)
}

/** Checks a plan, whoever made it, against the library and the answers. Returns what is wrong; empty means fine. */
export function checkPlan(days: unknown, p: Prefs, find: Find): string[] {
  if (!Array.isArray(days) || !days.every(isPlanDay)) return ['The plan isn’t in the expected form.']
  const bad: string[] = []
  const ok = allowed(p)
  if (days.length !== p.days) bad.push(`It has ${days.length} days, not ${p.days}.`)
  if (new Set(days.map((d) => d.weekday)).size !== days.length) bad.push('Two workouts are on the same day.')
  for (const d of days) {
    if (!d.title.trim() || !d.reason.trim()) bad.push('A day has no name or reason.')
    for (const i of d.items) {
      const e = find(i.ex)
      if (!e) bad.push(`“${i.ex}” isn’t in the library.`)
      else if (!ok(e)) bad.push(`${e.name} doesn’t match your equipment or limits.`)
      else if (!Number.isInteger(i.sets) || !Number.isInteger(i.target) || i.sets > 8 || i.target > (e.unit === 'seconds' ? 600 : 50) || i.rest > 300) bad.push(`${e.name} has unusual numbers.`)
    }
    if (new Set(d.items.map((i) => i.ex)).size !== d.items.length) bad.push(`${d.title} repeats an exercise.`)
    const long = minutesOf(d.items, find)
    if (long > p.minutes * 1.2 + 1) bad.push(`${d.title} takes ${long} minutes, not ${p.minutes}.`)
  }
  for (const a of days) {
    const b = days.find((d) => d.weekday === (a.weekday + 1) % 7)
    if (!b) continue
    const twice = hardMuscles(a.items, find).filter((m) => hardMuscles(b.items, find).includes(m))
    if (twice.length) bad.push(`${MUSCLES[twice[0]]} is trained hard two days in a row.`)
  }
  return bad
}

/** A ready workout for when no plan could be made. */
export const fallback = (t: Training, list: Workout[], p: Prefs, today: Day) => {
  const find = finder(t.exercises), ok = allowed(p)
  const fine = list.filter((w) => w.items.every((i) => { const e = find(i.ex); return e && ok(e) }))
  return suggest(t, fine, today, p.equipment, { tier: p.tier, minutes: p.minutes, muscle: p.muscles[0] })
}

/** Short lines on recent results, for the AI. */
export function recentLines(t: Training, today: Day) {
  const from = addDays(today, -42)
  const best = new Map<string, string>()
  for (const { ex, set, session } of rowsOf(t)) {
    if (session.day < from || ex.custom || ex.hidden) continue
    best.set(ex.id, `${ex.id}: ${ex.unit === 'seconds' ? `${set.seconds ?? 0} s` : `${set.reps ?? 0} reps`}${set.weight ? ` at ${set.weight} kg` : ''}${set.effort ? `, felt ${set.effort}` : ''}, ${session.day}`)
  }
  return [...best.values()].slice(-40)
}
