import { expect, test } from 'vitest'
import { EMPTY_TRAINING } from '../training/data'
import { DEFAULT_WIDGETS } from '../widgets/model'
import { applyRows, dirtyOf, hashOf, isLoss, newMeta, notePending, rowsOf, takes, tidyValue, type Synced } from './rows'
import { DEFAULT_TARGETS, type Entry } from './types'

const empty: Synced = { entries: [], targets: DEFAULT_TARGETS, name: '', training: EMPTY_TRAINING, widgets: DEFAULT_WIDGETS, habits: [], weightGoal: null, deskWidgets: null, meals: [], rest: 0 }
const note = (id: string, title = id): Entry => ({ id, kind: 'note', title, text: title, created: 1, day: '2027-01-01' })
const row = (data: unknown, o: object = {}) => ({ store: 'entries', id: (data as { id: string })?.id, data, deleted: false, changed: 5, seq: 1, ...o })
const never = () => false
const habit = (id: string) => ({ id, name: id, days: [0, 1, 2, 3, 4, 5, 6] })

test('field order and missing fields make no difference, values do', () => {
  expect(hashOf({ a: 1, b: { c: 2, d: undefined } })).toBe(hashOf({ b: { c: 2 }, a: 1 }))
  expect(hashOf({ a: 1 })).not.toBe(hashOf({ a: 2 }))
})
test('text the database refuses is made safe', () => {
  expect(tidyValue('a\ud83d')).toBe('a\ufffd')
  expect(tidyValue('😀 ok\0')).toBe('😀 ok')
})
test('settings nobody touched are not sent, unless they were synced before', () => {
  expect(rowsOf(empty, never).size).toBe(0)
  expect([...rowsOf({ ...empty, name: 'M' }, never).keys()]).toEqual(['settings/name'])
  expect([...rowsOf(empty, (k) => k === 'settings/rest').keys()]).toEqual(['settings/rest'])
})
test('a workout in progress stays on its device', () => {
  const base = { day: '2027-01-01', title: 'x', started: 1, items: [], at: 0, ms: 0, seen: 1 }
  const set = { exercise: 'squat', item: 0, at: 1, reps: 5 }
  const s = { ...empty, training: { ...EMPTY_TRAINING, sessions: [{ id: 'a', ...base }, { id: 'b', ...base, finished: 2 }], sets: [{ id: '1', session: 'a', ...set }, { id: '2', session: 'b', ...set }] } }
  expect([...rowsOf(s, never).keys()]).toEqual(['sessions/b', 'sets/2'])
})
test('adds, replaces, deletes and holds back what it can’t read', () => {
  const s = { ...empty, entries: [note('a'), note('b'), note('c')] }
  const { next, held } = applyRows(s, [row(note('b', 'new')), row({ id: 'c' }, { deleted: true, data: null, id: 'c' }), row(note('d')), row({ id: 'e', kind: 'from-the-future' })])
  expect(next.entries.map((e) => e.text)).toEqual(['a', 'new', 'd'])
  expect(held.map((h) => h.id)).toEqual(['e'])
})
test('sets wait for their workout', () => {
  const set = row({ id: '1', session: 'a', exercise: 'squat', item: 0, at: 1, reps: 5 }, { store: 'sets' })
  const one = applyRows(empty, [set])
  expect([one.next.training.sets.length, one.held.length]).toEqual([0, 1])
  const session = row({ id: 'a', day: '2027-01-01', title: 'x', started: 1, finished: 2, items: [], at: 0, ms: 0, seen: 1 }, { store: 'sessions' })
  const two = applyRows(one.next, [...one.held, session])
  expect([two.next.training.sets.length, two.held.length]).toEqual([1, 0])
})
test('habits end in the same order on both devices', () => {
  const put = (id: string, n: number) => row({ ...habit(id), n }, { store: 'habits' })
  const a = applyRows({ ...empty, habits: [habit('x'), habit('y')] }, [put('p', 0), put('q', 1)]).next
  const b = applyRows({ ...empty, habits: [habit('p'), habit('q')] }, [put('x', 0), put('y', 1)]).next
  expect(a.habits.map((h) => h.id)).toEqual(['p', 'x', 'q', 'y'])
  expect(b.habits).toEqual(a.habits)
})
test('deletions are noticed, except for rows being held back', () => {
  const meta = { ...newMeta('u'), rows: { 'entries/a': ['h', 1], 'entries/b': ['h', 1], 'entries/c': ['', 1] } as Record<string, [string, number]>, held: [{ ...row(note('b')) }] }
  expect([...dirtyOf(new Map(), meta)]).toEqual([['entries/a', '']])
})
test('the newest edit wins', () => {
  const local = rowsOf({ ...empty, entries: [note('a', 'mine')] }, never)
  const meta = { ...newMeta('u'), rows: { 'entries/a': ['old', 10] as [string, number] } }
  const dirty = dirtyOf(local, meta)
  const timed = { ...meta, pending: notePending(dirty, meta, 50)! }
  const theirs = (changed: number) => row(note('a', 'theirs'), { changed })
  expect(takes(theirs(10), local, dirty, timed)).toBe(false)
  expect(takes(theirs(40), local, dirty, timed)).toBe(false)
  expect(takes(theirs(60), local, dirty, timed)).toBe(true)
  expect(takes(theirs(40), local, dirty, meta)).toBe(true)
})
test('an edit keeps its time until it changes again', () => {
  const meta = newMeta('u'), dirty = new Map([['entries/a', 'h1']])
  const pending = notePending(dirty, meta, 1)!
  expect(notePending(dirty, { ...meta, pending }, 9)).toBe(null)
  expect(notePending(new Map([['entries/a', 'h2']]), { ...meta, pending }, 9)).toEqual({ 'entries/a': ['h2', 9] })
})
test('a device that lost its data doesn’t pass that on', () => {
  const rows = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`entries/${i}`, ['h', 1] as [string, number]]))
  expect(isLoss(new Map(), { ...newMeta('u'), rows })).toBe(true)
  const most = rowsOf({ ...empty, entries: Array.from({ length: 30 }, (_, i) => note(String(i))) }, never)
  expect(isLoss(most, { ...newMeta('u'), rows })).toBe(false)
})
