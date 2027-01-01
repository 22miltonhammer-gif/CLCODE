import { useSyncExternalStore } from 'react'
import { EMPTY_TRAINING, packTraining, readTraining, type Training } from '../training/data'
import { DEFAULT_WIDGETS, readWidgets, type Widget } from '../widgets/model'
import { readFocus, type Focus } from './focus'
import { isTick, readHabits, type Habit } from './habits'
import { isRepeat } from './repeat'
import { isItem, readMeals, type Meal } from './meals'
import { isDay, isTime } from './time'
import { DEFAULT_TARGETS, METRICS, type Draft, type Entry, type Targets } from './types'
import { readWeightGoal, type WeightGoal } from './weight'
import { isWide } from './wide'

/**
 * Everything lives in memory; IndexedDB is written behind it, one record per change.
 * Reads never wait, and a year of logging doesn't make a write slower.
 */
type State = {
  ready: boolean; entries: Entry[]; targets: Targets; name: string; training: Training; widgets: Widget[]; habits: Habit[]; weightGoal: WeightGoal | null; error: string | null
  /** The Today page on a computer. Null until it is changed there. */
  deskWidgets: Widget[] | null
  meals: Meal[]
  /** Days a week that may be missed without ending the day streak. */
  rest: number
  focus: Focus | null
}
const FRESH = { entries: [], targets: DEFAULT_TARGETS, name: '', training: EMPTY_TRAINING, widgets: DEFAULT_WIDGETS, habits: [], weightGoal: null, deskWidgets: null, meals: [], rest: 0, focus: null }
let state: State = { ready: false, error: null, ...FRESH }
const listeners = new Set<() => void>()

export function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const getState = () => state

/** Training keeps each kind of record in a store of its own. */
export const TRAINING = ['exercises', 'exerciseMuscles', 'workouts', 'routines', 'sessions', 'sets'] as const
export const STORES = ['entries', 'settings', ...TRAINING, 'trainingProfile'] as const
const KEYED = new Set<string>(['settings', 'trainingProfile'])
export type Stores = Record<(typeof STORES)[number], IDBObjectStore>

let db: IDBDatabase | null = null
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('command-center', 2)
    // Only ever adds stores, so everything already logged stays as it is.
    req.onupgradeneeded = () => {
      for (const s of STORES) {
        if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, KEYED.has(s) ? undefined : { keyPath: 'id' })
      }
    }
    req.onsuccess = () => {
      // Lets a newer version of the app, opened elsewhere, upgrade the database.
      req.result.onversionchange = () => req.result.close()
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  })
const read = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

const UNSAVED = 'This device isn’t saving changes. Export a backup from Settings, then reopen the app.'

export async function write(fn: (s: Stores) => void, names: readonly (keyof Stores)[] = ['entries', 'settings']) {
  const attempt = () =>
    new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(names, 'readwrite')
      fn(Object.fromEntries(names.map((n) => [n, tx.objectStore(n)])) as Stores)
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(tx.error)
    })
  try {
    if (!db) throw new Error('no database')
    try {
      await attempt()
    } catch (e) {
      // iOS can drop the connection while the app is in the background. Reconnect once.
      if (!(e instanceof DOMException && e.name === 'InvalidStateError')) throw e
      db = await open()
      await attempt()
    }
  } catch {
    set({ error: UNSAVED })
  }
}

/** What sync had written down, kept beside the data so that the two can't drift apart. */
export let savedSync: unknown

export async function load() {
  try {
    db = await open()
    const tx = db.transaction(STORES)
    const [entries, targets, name, widgets, habits, weightGoal, deskWidgets, meals, rest, focus, profile, syncing, ...rows] = await Promise.all([
      read(tx.objectStore('entries').getAll()),
      read(tx.objectStore('settings').get('targets')),
      read(tx.objectStore('settings').get('name')),
      read(tx.objectStore('settings').get('widgets')),
      read(tx.objectStore('settings').get('habits')),
      read(tx.objectStore('settings').get('weightGoal')),
      read(tx.objectStore('settings').get('deskWidgets')),
      read(tx.objectStore('settings').get('meals')),
      read(tx.objectStore('settings').get('rest')),
      read(tx.objectStore('settings').get('focus')),
      read(tx.objectStore('trainingProfile').get('me')),
      read(tx.objectStore('settings').get('sync')),
      ...TRAINING.map((n) => read<unknown[]>(tx.objectStore(n).getAll())),
    ])
    savedSync = syncing
    set({ ready: true, entries, targets: readTargets(targets, DEFAULT_TARGETS), name: isStr(name) ? name : '',
      widgets: readWidgets(widgets) ?? DEFAULT_WIDGETS, habits: readHabits(habits), weightGoal: readWeightGoal(weightGoal),
      deskWidgets: readWidgets(deskWidgets) ?? null, meals: readMeals(meals), rest: readRest(rest) ?? 0, focus: readFocus(focus),
      training: readTraining({ profile, ...Object.fromEntries(TRAINING.map((n, i) => [n, rows[i]])) }).data })
    void navigator.storage?.persist?.()
  } catch {
    set({ ready: true, error: UNSAVED })
  }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function add(draft: Draft): Entry {
  const entry = { ...draft, id: uid(), created: Date.now() } as Entry
  put(entry)
  return entry
}
/** Inserts or replaces by id. */
export function put(entry: Entry) {
  const i = state.entries.findIndex((e) => e.id === entry.id)
  set({ entries: i < 0 ? [...state.entries, entry] : state.entries.with(i, entry) })
  void write((s) => s.entries.put(entry))
}
export const remove = (id: string) => change([], [id])
/** Several at once, so that either all of it is saved or none. */
export function change(put: Entry[], gone: string[]) {
  const ids = new Set([...put.map((e) => e.id), ...gone])
  set({ entries: [...state.entries.filter((e) => !ids.has(e.id)), ...put] })
  void write((s) => { gone.forEach((id) => s.entries.delete(id)); put.forEach((e) => s.entries.put(e)) })
}
export function setTargets(targets: Targets) {
  set({ targets })
  void write((s) => s.settings.put(targets, 'targets'))
}
export function setName(name: string) {
  set({ name })
  void write((s) => s.settings.put(name, 'name'))
}
/** The layout of the Today page. */
export function setWidgets(widgets: Widget[]) {
  set({ widgets })
  void write((s) => s.settings.put(widgets, 'widgets'))
}
export function setHabits(habits: Habit[]) {
  set({ habits })
  void write((s) => s.settings.put(habits, 'habits'))
}
export function setWeightGoal(weightGoal: WeightGoal | null) {
  set({ weightGoal })
  void write((s) => s.settings.put(weightGoal, 'weightGoal'))
}
/** The layout of the Today page on a computer. */
export function setDeskWidgets(deskWidgets: Widget[] | null) {
  set({ deskWidgets })
  void write((s) => s.settings.put(deskWidgets, 'deskWidgets'))
}
export function setMeals(meals: Meal[]) {
  set({ meals })
  void write((s) => s.settings.put(meals, 'meals'))
}
export function setRest(rest: number) {
  set({ rest })
  void write((s) => s.settings.put(rest, 'rest'))
}
export function setFocus(focus: Focus | null) {
  set({ focus })
  void write((s) => s.settings.put(focus, 'focus'))
}
export function eraseAll() {
  set(FRESH)
  void write((s) => { for (const n of STORES) s[n].clear() }, STORES)
}

/* ---------- backup ---------- */

// The app's first name. Changing it would make older backups unreadable.
const APP = 'command-2027'
export const backup = () =>
  JSON.stringify({ app: APP, version: 1, exported: new Date().toISOString(), name: state.name, targets: state.targets, widgets: state.widgets, habits: state.habits, weightGoal: state.weightGoal, deskWidgets: state.deskWidgets, meals: state.meals, rest: state.rest, from: isWide() ? 'computer' : 'phone', entries: state.entries, training: packTraining(state.training) }, null, 1)

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const isStr = (s: unknown): s is string => typeof s === 'string'
const opt = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export const readRest = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 3 ? (v as number) : undefined)
/** Fills gaps from `base`, so backups from before a target existed still load. */
export function readTargets(t: unknown, base: Targets): Targets {
  const out = { ...base }
  if (isObj(t)) for (const k of Object.keys(out) as (keyof Targets)[]) if (isNum(t[k]) && t[k] > 0) out[k] = t[k]
  return out
}

const stepsOk = (l: unknown) => Array.isArray(l) && l.every((s) => isObj(s) && isStr(s.title) && opt(s.done, (d) => typeof d === 'boolean'))
const repeatOk = (e: Record<string, unknown>) => opt(e.repeat, isRepeat) && opt(e.skip, (s) => Array.isArray(s) && s.every(isDay))
export function isEntry(e: unknown): e is Entry {
  if (!isObj(e) || !isStr(e.id) || !e.id || !isStr(e.text) || !isNum(e.created) || e.created > 8.64e15 ||
      !isDay(e.day) || !opt(e.time, isTime)) return false
  switch (e.kind) {
    case 'food':
      return Array.isArray(e.items) && e.items.every(isItem)
    case 'workout':
      return isStr(e.activity) && [e.minutes, e.km, e.sets, e.reps, e.load].every((v) => opt(v, isNum))
    case 'event': return isStr(e.title) && opt(e.end, isTime) && repeatOk(e)
    case 'task':
      return isStr(e.title) && [1, 2, 3].includes(e.pri as number) && typeof e.hasDue === 'boolean' && opt(e.doneAt, isNum) && opt(e.of, isStr) && opt(e.steps, stepsOk) && repeatOk(e)
    case 'metric': return isStr(e.metric) && Object.hasOwn(METRICS, e.metric) && isNum(e.value)
    case 'note': return isStr(e.title)
    case 'habit': return isTick(e)
    default: return false
  }
}

/** Merges a backup by id, so importing never deletes what is already here. */
export function restore(json: string): { added: number; updated: number; skipped: number } {
  let data: unknown
  try { data = JSON.parse(json) } catch { throw new Error('That file isn’t a backup: it isn’t valid JSON.') }
  if (!isObj(data) || data.app !== APP || !Array.isArray(data.entries))
    throw new Error('That file isn’t a Comet backup. Choose one exported from this app.')
  const good = data.entries.filter(isEntry)
  const merged = new Map(state.entries.map((e) => [e.id, e]))
  let updated = 0
  for (const e of good) {
    if (merged.has(e.id)) updated++
    merged.set(e.id, e)
  }
  const added = merged.size - state.entries.length
  const targets = readTargets(data.targets, state.targets)
  const name = isStr(data.name) && data.name ? data.name.slice(0, 24) : state.name
  // Phone and computer each have a Today page of their own. The other one's copy of it may be old, so it only fills a gap.
  const widgets = (data.from === 'computer' && !isWide() && state.widgets !== DEFAULT_WIDGETS ? undefined : readWidgets(data.widgets)) ?? state.widgets
  const deskWidgets = (data.from === 'phone' && isWide() && state.deskWidgets ? undefined : readWidgets(data.deskWidgets)) ?? state.deskWidgets
  const meals = [...new Map([...state.meals, ...readMeals(data.meals)].map((m) => [m.id, m])).values()]
  const rest = readRest(data.rest) ?? state.rest
  const habits = [...new Map([...state.habits, ...readHabits(data.habits)].map((h) => [h.id, h])).values()]
  const weightGoal = readWeightGoal(data.weightGoal) ?? state.weightGoal
  // Backups from before the Training section simply have none of this.
  const incoming = readTraining(isObj(data.training) ? data.training : {})
  const had = state.training
  const mergeBy = <T extends { id: string }>(old: T[], next: T[]) => [...new Map([...old, ...next].map((x) => [x.id, x])).values()]
  const now = incoming.data
  let routines = mergeBy(had.routines, now.routines)
  // Only one plan can be running. One already on this phone stays the active one.
  const active = (had.routines.find((r) => r.active) ?? now.routines.find((r) => r.active))?.id
  routines = routines.map((r) => (r.active === (r.id === active) ? r : { ...r, active: r.id === active }))
  const training: Training = {
    profile: isObj(data.training) && isObj(data.training.profile) ? { ...now.profile, favourites: [...new Set([...had.profile.favourites, ...now.profile.favourites])] } : had.profile,
    exercises: mergeBy(had.exercises, now.exercises), workouts: mergeBy(had.workouts, now.workouts), routines,
    sessions: mergeBy(had.sessions, now.sessions), sets: mergeBy(had.sets, now.sets),
  }
  const known = new Set(had.sessions.map((x) => x.id))
  for (const x of now.sessions) if (known.has(x.id)) updated++
  set({ entries: [...merged.values()], targets, name, training, widgets, habits, weightGoal, deskWidgets, meals, rest })
  void write((s) => {
    good.forEach((e) => s.entries.put(e))
    s.settings.put(targets, 'targets')
    s.settings.put(name, 'name')
    s.settings.put(widgets, 'widgets')
    s.settings.put(habits, 'habits')
    s.settings.put(weightGoal, 'weightGoal')
    s.settings.put(deskWidgets, 'deskWidgets')
    s.settings.put(meals, 'meals')
    s.settings.put(rest, 'rest')
    const rows = packTraining(training)
    for (const n of TRAINING) for (const x of rows[n]) s[n].put(x)
    s.trainingProfile.put(training.profile, 'me')
  }, STORES)
  const sessions = now.sessions.filter((x) => !known.has(x.id)).length
  return { added: added + sessions, updated, skipped: data.entries.length - good.length + incoming.skipped }
}
