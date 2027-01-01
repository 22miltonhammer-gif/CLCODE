import { useSyncExternalStore } from 'react'
import { isDay, isTime } from './time'
import { DEFAULT_TARGETS, METRICS, type Draft, type Entry, type Targets } from './types'

/**
 * Everything lives in memory; IndexedDB is written behind it, one record per change.
 * Reads never wait, and a year of logging doesn't make a write slower.
 */
type State = { ready: boolean; entries: Entry[]; targets: Targets; name: string; error: string | null }
let state: State = { ready: false, entries: [], targets: DEFAULT_TARGETS, name: '', error: null }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const getState = () => state

let db: IDBDatabase | null = null
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('command-center', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('entries', { keyPath: 'id' })
      req.result.createObjectStore('settings')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
const read = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

const UNSAVED = 'This phone isn’t saving changes. Export a backup from Settings, then reopen the app.'

async function write(fn: (entries: IDBObjectStore, settings: IDBObjectStore) => void) {
  const attempt = () =>
    new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(['entries', 'settings'], 'readwrite')
      fn(tx.objectStore('entries'), tx.objectStore('settings'))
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

export async function load() {
  try {
    db = await open()
    const tx = db.transaction(['entries', 'settings'])
    const [entries, targets, name] = await Promise.all([
      read(tx.objectStore('entries').getAll()),
      read(tx.objectStore('settings').get('targets')),
      read(tx.objectStore('settings').get('name')),
    ])
    set({ ready: true, entries, targets: readTargets(targets, DEFAULT_TARGETS), name: isStr(name) ? name : '' })
    void navigator.storage?.persist?.()
  } catch {
    set({ ready: true, error: UNSAVED })
  }
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function add(draft: Draft): Entry {
  const entry = { ...draft, id: uid(), created: Date.now() } as Entry
  put(entry)
  return entry
}
/** Inserts or replaces by id. */
export function put(entry: Entry) {
  const i = state.entries.findIndex((e) => e.id === entry.id)
  set({ entries: i < 0 ? [...state.entries, entry] : state.entries.with(i, entry) })
  void write((s) => s.put(entry))
}
export function remove(id: string) {
  set({ entries: state.entries.filter((e) => e.id !== id) })
  void write((s) => s.delete(id))
}
export function setTargets(targets: Targets) {
  set({ targets })
  void write((_, s) => s.put(targets, 'targets'))
}
export function setName(name: string) {
  set({ name })
  void write((_, s) => s.put(name, 'name'))
}
export function eraseAll() {
  set({ entries: [], targets: DEFAULT_TARGETS, name: '' })
  void write((e, s) => { e.clear(); s.clear() })
}

/* ---------- backup ---------- */

// The app's first name. Changing it would make older backups unreadable.
const APP = 'command-2027'
export const backup = () =>
  JSON.stringify({ app: APP, version: 1, exported: new Date().toISOString(), name: state.name, targets: state.targets, entries: state.entries }, null, 1)

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const isStr = (s: unknown): s is string => typeof s === 'string'
const opt = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** Fills gaps from `base`, so backups from before a target existed still load. */
function readTargets(t: unknown, base: Targets): Targets {
  const out = { ...base }
  if (isObj(t)) for (const k of Object.keys(out) as (keyof Targets)[]) if (isNum(t[k]) && t[k] > 0) out[k] = t[k]
  return out
}

export function isEntry(e: unknown): e is Entry {
  if (!isObj(e) || !isStr(e.id) || !e.id || !isStr(e.text) || !isNum(e.created) || e.created > 8.64e15 ||
      !isDay(e.day) || !opt(e.time, isTime)) return false
  switch (e.kind) {
    case 'food':
      return Array.isArray(e.items) && e.items.every((i) =>
        isObj(i) && isStr(i.name) && isStr(i.qty) && typeof i.known === 'boolean' &&
        [i.kcal, i.p, i.c, i.f].every(isNum) && opt(i.water, isNum))
    case 'workout':
      return isStr(e.activity) && [e.minutes, e.km, e.sets, e.reps, e.load].every((v) => opt(v, isNum))
    case 'event': return isStr(e.title) && opt(e.end, isTime)
    case 'task':
      return isStr(e.title) && [1, 2, 3].includes(e.pri as number) && typeof e.hasDue === 'boolean' && opt(e.doneAt, isNum)
    case 'metric': return isStr(e.metric) && Object.hasOwn(METRICS, e.metric) && isNum(e.value)
    case 'note': return isStr(e.title)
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
  set({ entries: [...merged.values()], targets, name })
  void write((s, t) => { good.forEach((e) => s.put(e)); t.put(targets, 'targets'); t.put(name, 'name') })
  return { added, updated, skipped: data.entries.length - good.length }
}
