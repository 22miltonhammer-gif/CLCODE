import { useSyncExternalStore } from 'react'
import { packTraining } from '../training/data'
import { CloudError, PAGE, endSession, keepSession, pull, push, session, wipe, type Push, type Session } from './cloud'
import { applyRows, dirtyOf, isLoss, keyOf, newMeta, notePending, rowsOf, takes, tidyValue, type Local, type Meta } from './rows'
import { STORES, TRAINING, eraseAll, getState, savedSync, set, subscribe, write, type Stores } from './store'

/**
 * Keeps signed-in devices the same. Without an account nothing in here runs.
 * The app goes on reading and writing its own copy; this compares that copy with what the server last had,
 * fetches what is new, and sends what changed. So it works offline and catches up later.
 */
export type SyncView = { email: string | null; busy: boolean; waiting: number; synced: number | null; error: string | null; ended: boolean }
let view: SyncView = { email: null, busy: false, waiting: 0, synced: null, error: null, ended: false }
const watchers = new Set<() => void>()
const show = (next: Partial<SyncView>) => { view = { ...view, ...next }; watchers.forEach((w) => w()) }
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w) } }
export const useSync = () => useSyncExternalStore(watch, () => view)

let meta: Meta | null = null
/** Rows the server turned down. Left alone until they change, so one of them can't hold up the rest. */
const refused = new Map<string, string>()
const BATCH = 200

const readMeta = (v: unknown): Meta | null => {
  const m = v as Meta
  const obj = (x: unknown) => typeof x === 'object' && x !== null
  return obj(m) && typeof m.user === 'string' && typeof m.cursor === 'number' && obj(m.rows) && obj(m.pending) && Array.isArray(m.held) ? m : null
}
const here = (m: Meta) => rowsOf(getState(), (k) => !!m.rows[k])
const saveMeta = (m: Meta) => write((s) => s.settings.put(m, 'sync'), ['settings'])

/* ---------- one round ---------- */

/** Takes in what the server has that is new here. Done in one go, so nothing can be typed halfway through. */
async function take(rows: Awaited<ReturnType<typeof pull>>, cursor: number, m: Meta) {
  const local = here(m), dirty = dirtyOf(local, m)
  const latest = new Map([...m.held, ...rows].map((r) => [keyOf(r), r]))
  const wins = [...latest.values()].filter((r) => takes(r, local, dirty, m))
  const before = getState()
  const { next, held } = applyRows(before, wins)
  const skipped = new Set(held.map(keyOf))
  const now: Meta = { ...m, cursor, rows: { ...m.rows }, pending: { ...m.pending }, held }
  for (const r of latest.values()) {
    const k = keyOf(r)
    if (skipped.has(k)) continue
    // A change here that wins still has to count as later than what it replaces.
    if (!wins.includes(r)) { now.rows[k] = [now.rows[k]?.[0] ?? '', r.changed]; continue }
    now.rows[k] = ['', r.changed]
    delete now.pending[k]
  }
  if (m.full) {
    // Gone from the server altogether, as after "Delete the online copy": send it again.
    for (const k in now.rows) if (!latest.has(k)) delete now.rows[k]
    now.full = false
  }
  // As it reads on this device, which an older version of the app may see differently.
  const after = rowsOf(next, (k) => !!now.rows[k])
  for (const r of wins) {
    const k = keyOf(r)
    if (!skipped.has(k) && now.rows[k]) now.rows[k][0] = after.get(k)?.hash ?? ''
  }
  meta = now
  if (wins.every((r) => skipped.has(keyOf(r)))) return saveMeta(now)
  set(next)
  await write((s) => store(s, before, next, now), STORES)
}

/** Writes only the records that are different. */
function store(s: Stores, was: ReturnType<typeof getState>, next: Pick<ReturnType<typeof getState>, 'entries' | 'targets' | 'name' | 'training' | 'widgets' | 'habits' | 'weightGoal' | 'deskWidgets' | 'meals' | 'rest'>, m: Meta) {
  const list = (name: 'entries' | (typeof TRAINING)[number], a: readonly { id: string }[], b: readonly { id: string }[]) => {
    if (a === b) return
    const old = new Map(a.map((x) => [x.id, x]))
    for (const x of b) { if (old.get(x.id) !== x) s[name].put(x); old.delete(x.id) }
    for (const id of old.keys()) s[name].delete(id)
  }
  list('entries', was.entries, next.entries)
  const a = packTraining(was.training), b = packTraining(next.training)
  for (const n of TRAINING) {
    const source = n === 'exerciseMuscles' ? 'exercises' : n
    if (was.training[source] !== next.training[source]) list(n, a[n], b[n])
  }
  if (a.profile !== b.profile) s.trainingProfile.put(b.profile, 'me')
  for (const k of ['targets', 'name', 'widgets', 'habits', 'weightGoal', 'deskWidgets', 'meals', 'rest'] as const) if (was[k] !== next[k]) s.settings.put(next[k], k)
  s.settings.put(m, 'sync')
}

/** Sends what changed here. A row that the server won't take is set aside instead of stopping the others. */
async function send(user: string) {
  const todo = [...dirtyOf(here(meta!), meta!)].filter(([k, hash]) => refused.get(k) !== hash)
  for (let i = 0; i < todo.length; i += BATCH) {
    const part = todo.slice(i, i + BATCH)
    const local = here(meta!)
    await sendPart(user, part.flatMap(([k]) => {
      const l: Local | undefined = local.get(k)
      const base = meta!.rows[k]
      if (!l && !base?.[0]) return []
      const at = k.indexOf('/')
      const changed = Math.max(meta!.pending[k]?.[1] ?? Date.now(), (base?.[1] ?? 0) + 1)
      return [{ hash: l?.hash ?? '', row: { store: k.slice(0, at), id: k.slice(at + 1), data: l ? tidyValue(l.data) : null, deleted: !l, changed } }]
    }))
  }
}
async function sendPart(user: string, part: { hash: string; row: Push }[]): Promise<void> {
  if (!part.length) return
  try {
    await push(user, part.map((p) => p.row))
  } catch (e) {
    // Only when the rows themselves are at fault, not the sign-in or the table.
    if (!(e instanceof CloudError) || e.kind !== 'refused' || !/^(22|23|54)/.test(e.code)) throw e
    if (part.length === 1) { refused.set(keyOf(part[0].row), part[0].hash); return }
    const half = part.length >> 1
    await sendPart(user, part.slice(0, half))
    return sendPart(user, part.slice(half))
  }
  if (meta?.user !== user) return
  const m: Meta = { ...meta, rows: { ...meta.rows }, pending: { ...meta.pending } }
  for (const { hash, row } of part) {
    const k = keyOf(row)
    m.rows[k] = [hash, row.changed]
    if (m.pending[k]?.[0] === hash) delete m.pending[k]
  }
  meta = m
  await saveMeta(m)
}

let running: Promise<void> | null = null
let again = false
/** Rows that were unreadable last time are tried once more after each start, as the app may be newer now. */
let retry = true
/** One round: first fetch, then send. Calls during a round lead to one more after it. */
export function sync(): Promise<void> {
  if (running) { again = true; return running }
  running = (async () => {
    do { again = false; await round() } while (again)
  })().finally(() => { running = null })
  return running
}
async function round() {
  const s = session()
  if (!s || !meta || meta.user !== s.user) return status()
  // With a copy that can't be saved or wasn't loaded, comparing would do harm.
  if (!getState().ready || getState().error) return show({ error: 'Sync is paused, because this device isn’t saving.' })
  if (!meta.full && isLoss(here(meta), meta)) meta = newMeta(s.user)
  note()
  show({ busy: true })
  try {
    const rows = []
    let cursor = meta.full ? 0 : meta.cursor
    for (;;) {
      const page = await pull(s.user, cursor)
      rows.push(...page)
      if (page.length) cursor = page.at(-1)!.seq
      if (page.length < PAGE) break
    }
    if (stopped(s.user)) return
    if (rows.length || meta.full || (retry && meta.held.length)) await take(rows, cursor, meta)
    retry = false
    if (getState().error || stopped(s.user)) return
    await send(s.user)
    if (stopped(s.user)) return
    meta = { ...meta, synced: Date.now() }
    show({ error: refused.size ? `${refused.size} ${refused.size === 1 ? 'entry' : 'entries'} couldn’t be synced. ${refused.size === 1 ? 'It is' : 'They are'} still on this device.` : null })
  } catch (e) {
    if (!(e instanceof CloudError)) { show({ error: 'Sync ran into a problem. Your data on this device is fine.' }); throw e }
    const missing = e.code === 'PGRST205' || e.code === '42P01'
    show({ error: missing ? 'The storage in Supabase isn’t set up yet.' : e.message })
  } finally { status() }
}
const stopped = (user: string) => meta?.user !== user || session()?.user !== user

/** Times changes as they are made, also while offline or signed out for a while. */
function note() {
  if (!meta || meta.full || getState().error || isLoss(here(meta), meta)) return 0
  const dirty = dirtyOf(here(meta), meta)
  const pending = notePending(dirty, meta, Date.now())
  if (pending) { meta = { ...meta, pending }; void saveMeta(meta) }
  return dirty.size
}
function status() {
  const s = session()
  show({
    busy: false, email: s?.email ?? null, ended: !s && !!meta, synced: meta?.synced ?? null,
    waiting: meta && !meta.full ? [...dirtyOf(here(meta), meta)].filter(([k, h]) => refused.get(k) !== h).length : 0,
  })
}

/* ---------- when ---------- */

let started = false
export function startSync() {
  if (started) return
  started = true
  meta = readMeta(savedSync)
  // Signed in, but nothing written down: compare everything from the start.
  const s = session()
  if (s && !getState().error && meta?.user !== s.user) meta = newMeta(s.user)
  status()
  let timer = 0
  let state = getState()
  subscribe(() => {
    const now = getState()
    const same = (['entries', 'targets', 'name', 'training', 'widgets', 'habits', 'weightGoal', 'deskWidgets', 'meals', 'rest'] as const).every((k) => now[k] === state[k])
    state = now
    if (same || !meta) return
    clearTimeout(timer)
    timer = window.setTimeout(() => { if (note()) { status(); void sync() } }, 1000)
  })
  const wake = () => { if (session() && document.visibilityState === 'visible') void sync() }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') return wake()
    // Leaving: note it now, and send it if there is still time.
    clearTimeout(timer)
    if (note() && session()) void sync()
  })
  addEventListener('online', wake)
  addEventListener('focus', wake)
  // Signed in or out in another window.
  addEventListener('storage', (e) => {
    if (e.key !== 'comet-session') return
    const now = session()
    // The other window may have cleared this device. Writing down an old comparison could then delete things online.
    if (!now || meta?.user !== now.user) meta = null
    status()
    wake()
  })
  setInterval(wake, 30_000)
  wake()
}

/* ---------- the account ---------- */

/** Whether this device still holds what another account synced to it. */
export const isOthers = (s: Session) => !!meta && meta.user !== s.user
export async function link(s: Session, clear = false) {
  await running?.catch(() => {})
  if (clear) await forget()
  keepSession(s)
  refused.clear()
  meta = meta?.user === s.user ? { ...meta, full: true, cursor: 0 } : newMeta(s.user)
  await saveMeta(meta)
  show({ email: s.email, ended: false, error: null })
  await sync()
}
/** Empties this device only. What is online stays there. */
async function forget() {
  meta = null
  refused.clear()
  eraseAll()
}
export async function signOut(clear = false) {
  // Last chance to send what was just changed, before it is cleared.
  if (clear) {
    await sync()
    if (view.error || view.waiting || view.ended) throw new Error('Not everything has been synced yet, so nothing was cleared. Try again when you’re online.')
  }
  await endSession()
  if (clear) await forget()
  show({ error: null })
  status()
}
/** Erases this device. Signs out first, so that the online copy isn't touched. */
export async function eraseDevice() {
  await endSession()
  await forget()
  show({ error: null })
  status()
}
/** Deletes what is online and signs out everywhere. Every device keeps its own copy. */
export async function deleteOnline() {
  const s = session()
  if (!s) return
  await running?.catch(() => {})
  await wipe(s.user)
  // From here on nothing may be sent again.
  meta = null
  await write((x) => x.settings.delete('sync'), ['settings'])
  await endSession(true).catch(() => endSession())
  show({ error: null })
  status()
}
