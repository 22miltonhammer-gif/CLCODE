import { EMPTY_TRAINING, bare, linksOf, readTraining, type Training } from '../training/data'
import type { Exercise, Routine, Session, SetLog, Workout } from '../training/types'
import { DEFAULT_WIDGETS, readWidgets, type Widget } from '../widgets/model'
import { readHabits, type Habit } from './habits'
import { readMeals, type Meal } from './meals'
import { isEntry, readRest, readTargets } from './store'
import { DEFAULT_TARGETS, type Entry, type Targets } from './types'
import { readWeightGoal, type WeightGoal } from './weight'

/**
 * Everything that syncs, as rows that can be compared one by one.
 * Left out on purpose: a running focus timer and a workout in progress belong to the device they were started on.
 */
export type Synced = {
  entries: Entry[]; targets: Targets; name: string; training: Training; widgets: Widget[]; habits: Habit[]
  weightGoal: WeightGoal | null; deskWidgets: Widget[] | null; meals: Meal[]; rest: number
}
export type Local = { store: string; id: string; data: unknown; hash: string }
/** Single values, and what each one is until it is changed. */
const PLAIN: { [K in 'targets' | 'name' | 'widgets' | 'deskWidgets' | 'weightGoal' | 'rest']: Synced[K] } = {
  targets: DEFAULT_TARGETS, name: '', widgets: DEFAULT_WIDGETS, deskWidgets: null, weightGoal: null, rest: 0,
}
export const keyOf = (r: { store: string; id: string }) => `${r.store}/${r.id}`

/* ---------- comparing ---------- */

/** The database refuses half an emoji, which cutting a text short can leave behind. */
const text = (s: string) => s.replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]|\0/g, (m) => (m.length === 2 ? m : m === '\0' ? '' : '\ufffd'))
/** The same value in one fixed form, whatever order its fields were in. */
export function tidyValue(v: unknown): unknown {
  if (typeof v === 'string') return text(v)
  if (Array.isArray(v)) return v.map((x) => tidyValue(x ?? null))
  if (typeof v !== 'object' || v === null) return v ?? null
  const o = v as Record<string, unknown>
  return Object.fromEntries(Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => [text(k), tidyValue(o[k])]))
}
export function hashOf(v: unknown): string {
  const s = JSON.stringify(tidyValue(v))
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) + s.length.toString(36)
}
// Records are replaced, never changed in place, so each needs reading only once.
const seen = new WeakMap<object, string>()
const quick = (o: object) => seen.get(o) ?? (seen.set(o, hashOf(o)), seen.get(o)!)

/** What is on this device. `known` says whether a row has been synced before: until then, a setting nobody touched isn't sent. */
export function rowsOf(s: Synced, known: (key: string) => boolean): Map<string, Local> {
  const out = new Map<string, Local>()
  const put = (store: string, id: string, data: unknown, hash: string) => out.set(`${store}/${id}`, { store, id, data, hash })
  for (const e of s.entries) put('entries', e.id, e, quick(e))
  s.habits.forEach((h, n) => { const d = { ...h, n }; put('habits', h.id, d, hashOf(d)) })
  s.meals.forEach((m, n) => { const d = { ...m, n }; put('meals', m.id, d, hashOf(d)) })
  const t = s.training
  const done = new Set(t.sessions.filter((x) => x.finished).map((x) => x.id))
  for (const x of t.exercises) put('exercises', x.id, x, quick(x))
  for (const x of t.workouts) put('workouts', x.id, x, quick(x))
  for (const x of t.routines) put('routines', x.id, x, quick(x))
  for (const x of t.sessions) if (done.has(x.id)) put('sessions', x.id, x, quick(x))
  for (const x of t.sets) if (done.has(x.session)) put('sets', x.id, x, quick(x))
  const one = (id: string, value: unknown, fresh: unknown) => {
    const hash = hashOf(value)
    if (hash !== hashOf(fresh) || known(`settings/${id}`)) put('settings', id, value, hash)
  }
  for (const k of Object.keys(PLAIN) as (keyof typeof PLAIN)[]) one(k, s[k], PLAIN[k])
  one('training', t.profile, EMPTY_TRAINING.profile)
  return out
}

/* ---------- applying ---------- */

type Change = { store: string; id: string; data: unknown; deleted: boolean }
const LISTS = ['exercises', 'workouts', 'routines', 'sessions', 'sets'] as const

/** One row checked the way a backup is. Undefined when this version of the app can't read it. */
function check(r: Change): unknown {
  const d = r.data as Record<string, unknown>
  if (r.store === 'settings') {
    switch (r.id) {
      case 'targets': return typeof d === 'object' && d ? readTargets(d, DEFAULT_TARGETS) : undefined
      case 'name': return typeof r.data === 'string' ? r.data.slice(0, 24) : undefined
      case 'widgets': return readWidgets(r.data)
      case 'deskWidgets': return r.data === null ? null : readWidgets(r.data)
      case 'weightGoal': return r.data === null ? null : readWeightGoal(r.data) ?? undefined
      case 'rest': return readRest(r.data)
      case 'training': return typeof d === 'object' && d ? readTraining({ profile: d }).data.profile : undefined
    }
    return undefined
  }
  if (typeof d !== 'object' || !d || d.id !== r.id) return undefined
  switch (r.store) {
    case 'entries': return isEntry(d) ? d : undefined
    case 'habits': return readHabits([d])[0]
    case 'meals': return readMeals([d])[0]
    case 'exercises': {
      const e = d as unknown as Exercise
      if (![e.primary, e.secondary].every(Array.isArray)) return undefined
      return readTraining({ exercises: [bare(e)], exerciseMuscles: linksOf(e) }).data.exercises[0]
    }
    case 'workouts': case 'routines': return readTraining({ [r.store]: [d] }).data[r.store][0]
    case 'sessions': return d.finished ? readTraining({ sessions: [d] }).data.sessions[0] : undefined
    // Only its own fields here. Whether its workout is known is looked at below.
    case 'sets': return readTraining({ sets: [d], sessions: [{ id: d.session, day: '2027-01-01', title: '', started: 0, items: [], at: 0, ms: 0, seen: 0 }] }).data.sets[0]
  }
  return undefined
}

/** Puts rows from the server into the state. `held` are those that can't be used yet; they are tried again later. */
export function applyRows<R extends Change>(s: Synced, rows: R[]): { next: Synced; held: R[] } {
  const next: Synced = { ...s, training: { ...s.training } }
  const held: R[] = []
  const by = new Map<string, Map<string, { value?: unknown; row: R }>>()
  for (const row of rows) {
    const value = row.deleted ? undefined : check(row)
    if (value === undefined && !row.deleted) { held.push(row); continue }
    if (row.store === 'settings') {
      if (row.deleted) continue
      if (row.id === 'training') next.training.profile = value as Training['profile']
      else Object.assign(next, { [row.id]: value })
    } else (by.get(row.store) ?? by.set(row.store, new Map()).get(row.store)!).set(row.id, { value, row })
  }
  const merge = <T extends { id: string }>(store: string, old: T[]): T[] => {
    const changes = by.get(store)
    if (!changes) return old
    const rest = new Map(changes)
    const kept = old.flatMap((x) => {
      const c = rest.get(x.id)
      if (!c) return [x]
      rest.delete(x.id)
      return c.value === undefined ? [] : [c.value as T]
    })
    return [...kept, ...[...rest.values()].flatMap((c) => (c.value === undefined ? [] : [c.value as T]))]
  }
  // Habits and meals have an order of their own, kept as `n`. Ties fall the same way on every device.
  const ordered = <T extends { id: string }>(store: string, old: T[]): T[] => {
    const changes = by.get(store)
    if (!changes) return old
    const at = new Map(old.map((x, i) => [x.id, i]))
    for (const [id, c] of changes) if (c.value !== undefined) at.set(id, Number((c.row.data as { n?: number }).n ?? 1e6))
    return merge(store, old).sort((a, b) => at.get(a.id)! - at.get(b.id)! || (a.id < b.id ? -1 : 1))
  }
  next.entries = merge('entries', s.entries)
  next.habits = ordered('habits', s.habits)
  next.meals = ordered('meals', s.meals)
  for (const k of LISTS) Object.assign(next.training, { [k]: merge<Exercise | Workout | Routine | Session | SetLog>(k, s.training[k]) })
  // A set is no use without its workout, which may still be on its way.
  const sets = by.get('sets')
  if (sets) {
    const ids = new Set(next.training.sessions.map((x) => x.id))
    next.training.sets = next.training.sets.filter((x) => {
      const c = sets.get(x.id)
      if (!c || ids.has(x.session)) return true
      held.push(c.row)
      return false
    })
  }
  // Two devices can each have started a plan. The newest one runs.
  const running = next.training.routines.filter((r) => r.active)
  if (running.length > 1) {
    const id = running.reduce((a, b) => (b.created > a.created || (b.created === a.created && b.id > a.id) ? b : a)).id
    next.training.routines = next.training.routines.map((r) => (r.active && r.id !== id ? { ...r, active: false } : r))
  }
  return { next, held }
}

/* ---------- what has changed, and who wins ---------- */

/** `rows`: each row as the server last had it, by hash ('' once deleted), and when it was edited. `pending`: edits here, not sent yet. */
export type Meta = {
  user: string; cursor: number
  /** Set by signing in: everything is compared once, from the start. */
  full: boolean
  rows: Record<string, [hash: string, changed: number]>
  pending: Record<string, [hash: string, time: number]>
  held: (Change & { changed: number })[]
  synced?: number
}
export const newMeta = (user: string): Meta => ({ user, cursor: 0, full: true, rows: {}, pending: {}, held: [] })

/** Rows that differ from what the server last had. A hash of '' means deleted here. */
export function dirtyOf(local: Map<string, Local>, meta: Meta): Map<string, string> {
  const out = new Map<string, string>()
  for (const [k, r] of local) if (meta.rows[k]?.[0] !== r.hash) out.set(k, r.hash)
  const held = new Set(meta.held.map(keyOf))
  for (const k in meta.rows) if (meta.rows[k][0] && !local.has(k) && !held.has(k)) out.set(k, '')
  return out
}

/** Nearly everything gone at once means this device lost its data. Nobody deletes like that, so it must not be passed on. */
export const isLoss = (local: Map<string, Local>, meta: Meta) => {
  const had = Object.values(meta.rows).filter((r) => r[0]).length
  return had - local.size > 20 && local.size < had * 0.1
}

/** Notes when each change was made, which decides who wins if the other device changed it too. */
export function notePending(dirty: Map<string, string>, meta: Meta, now: number): Meta['pending'] | null {
  let changed = Object.keys(meta.pending).length !== dirty.size
  const pending: Meta['pending'] = {}
  for (const [k, hash] of dirty) {
    const had = meta.pending[k]
    if (had?.[0] !== hash) changed = true
    pending[k] = had?.[0] === hash ? had : [hash, now]
  }
  return changed ? pending : null
}

/** Whether a row from the server should replace what is here. */
export function takes(row: Change & { changed: number }, local: Map<string, Local>, dirty: Map<string, string>, meta: Meta): boolean {
  const k = keyOf(row)
  if (!dirty.has(k)) return true
  const base = meta.rows[k]
  // The server still has what this device started from, so the change here is the newer one.
  if (base && row.changed === base[1]) return false
  if ((local.get(k)?.hash ?? '') === (row.deleted ? '' : hashOf(row.data))) return true
  return row.changed > (meta.pending[k]?.[1] ?? 0)
}
