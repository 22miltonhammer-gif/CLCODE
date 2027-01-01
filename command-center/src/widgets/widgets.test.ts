import { expect, test } from 'vitest'
import { EMPTY_TRAINING } from '../training/data'
import { DEFAULT_TARGETS, type Entry } from '../lib/types'
import { DEFAULT_WIDGETS, def, GALLERY, insert, looksOf, periodsOf, readWidgets, STATS, tidy, type StatId, type Widget } from './model'
import { parse } from '../lib/parse'
import { EXAMPLE, valueOf, type Data } from './values'

const today = '2027-03-17'
const food = (day: string, kcal: number): Entry => ({ id: day + kcal, text: '', created: 1, day, kind: 'food', items: [{ name: 'x', qty: '1', known: true, kcal, p: 30, c: 10, f: 5 }] })
const sets = (ex: string, ago: number[], reps: number) => ago.map((a, i) => {
  const day = `2027-03-${String(17 - a).padStart(2, '0')}`
  const id = `${ex}${i}`
  return { session: { id, day, title: ex, started: 1, finished: 2, ms: 1, seen: 1, at: 0, items: [] }, set: { id: `s${id}`, session: id, exercise: ex, item: 0, at: 1, effort: 'good' as const, reps } }
})
const logs = [...sets('pushup', [0, 2, 4], 20), ...sets('squat', [1], 10)]
const data: Data = {
  entries: [food(today, 500), food('2027-03-16', 1500), ...[['2027-03-01', 80], ['2027-03-16', 78]].map(([day, value]) => ({ id: `w${day}`, text: '', created: 1, day, kind: 'metric', metric: 'weight', value }) as Entry)],
  habits: [{ id: 'h', name: 'Read', days: [0, 1, 2, 3, 4, 5, 6] }], weightGoal: { target: 75, start: 80, from: '2027-03-01', pace: 0.5 },
  targets: DEFAULT_TARGETS, today, t: { ...EMPTY_TRAINING, sessions: logs.map((x) => x.session), sets: logs.map((x) => x.set) },
}
const empty: Data = { entries: [], targets: DEFAULT_TARGETS, today, t: EMPTY_TRAINING, habits: [], weightGoal: null }
const show = (stat: StatId, more: Partial<Widget> = {}, d = data) => valueOf(tidy({ id: 'x', type: 'stat', size: 'small', stat, ...more }), d)

test('numbers come from what is logged', () => {
  expect(show('kcal')).toMatchObject({ value: 500, goal: 2600 })
  expect(show('kcal', { period: 'week' }).value).toBe(1000) // days without food don't count as zero
  expect(show('kcalLeft').text).toBe('2,100')
  expect(show('mostTrained').text).toBe('Chest')
  expect(show('strongest').text).toBe('Chest')
  expect(show('leastTrained').value).toBe(0)
  expect(show('muscleSets', { muscle: 'chest', period: 'month' }).value).toBe(3)
  expect(show('muscleScore', { muscle: 'quads' })).toMatchObject({ value: undefined, note: '1 of 3 sessions' })
  expect(show('exercise', { exercise: 'squat' }).text).toBe('10 reps')
  expect(show('weightGoal', { look: 'ring' })).toMatchObject({ value: 2, goal: 5 })
  expect(show('weightGoal').text).toBe('3')
  expect(show('habitStreak')).toMatchObject({ title: 'Read', value: 0 })
  expect(show('habitDays')).toMatchObject({ value: 0, goal: 7 })
  expect(show('habitDays', {}, empty).value).toBeUndefined()
  expect(show('weight')).toMatchObject({ value: 78, note: '−2 in 30 days' })
})

test('every widget works with every setting, with and without data', () => {
  for (const s of Object.keys(STATS) as StatId[]) for (const look of looksOf(s)) for (const period of [undefined, ...periodsOf(s)]) for (const d of [data, empty]) {
    const v = show(s, { look, period }, d)
    expect(v.title, s).toBeTruthy()
    expect(Number.isNaN(v.value), s).toBe(false)
    if ((look === 'ring' || look === 'bar') && v.value !== undefined) expect(v.goal, s).toBeGreaterThan(0)
    if (look === 'chart' && (v.points || v.value !== undefined)) expect(v.points?.every((p) => Number.isFinite(p.value)), s).toBe(true)
  }
  for (const s of ['mostTrained', 'leastTrained', 'strongest', 'record', 'weight', 'exercise'] as const) expect(show(s, {}, empty).value, s).toBeUndefined()
})

test('ready-made widgets are complete, and the standard page is unchanged', () => {
  for (const g of GALLERY) for (const w of g.list) expect(tidy({ ...w, id: 'x' }), def(w.stat ?? 'kcal').label).toMatchObject(w)
  expect(DEFAULT_WIDGETS.map((w) => w.stat ?? w.type)).toEqual(['goals', 'water', 'workouts', 'protein', 'habits', 'tasks', 'log'])
  expect(insert(DEFAULT_WIDGETS, { id: 'n', type: 'macros', size: 'wide' }).findIndex((w) => w.id === 'n')).toBe(5)
})

test('a stored layout survives, and damaged parts are dropped', () => {
  expect(readWidgets(JSON.parse(JSON.stringify(DEFAULT_WIDGETS)))).toEqual(DEFAULT_WIDGETS)
  expect(readWidgets(undefined)).toBeUndefined()
  expect(readWidgets([])).toEqual([])
  expect(readWidgets([null, 5, { id: 'a', type: 'nope' }, { id: 'b', type: 'stat', stat: 'toString' }, { id: 'c', type: 'stat', stat: 'kcal', look: 'x', goal: -1, tone: 'pink', period: 'all' }, { id: 'c', type: 'log' }]))
    .toEqual([{ id: 'c', type: 'stat', stat: 'kcal', look: 'number', period: 'day', size: 'wide' }])
})

test('the examples shown in empty widgets can be typed', () => {
  for (const [metric, text] of Object.entries(EXAMPLE)) expect(parse(text, Date.parse('2027-03-17T12:00:00Z'))?.draft, text).toMatchObject({ kind: 'metric', metric })
})
