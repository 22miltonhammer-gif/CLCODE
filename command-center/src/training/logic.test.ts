import { expect, test } from 'vitest'
import { addDays } from '../lib/time'
import type { Entry } from '../lib/types'
import { weeks } from '../lib/stats'
import { EMPTY_TRAINING, packTraining, readTraining, type Training } from './data'
import { weekStreak } from './day'
import { BUILT_IN, LIBRARY } from './library'
import { allowed, buildPlan, checkPlan, fallback } from './plan'
import { lastTime, progress, records, sessionEntries, setScore, strength, suggest, weeklySets } from './stats'
import { EQUIPMENT_IDS, GOALS, TIERS, type Equipment, type Prefs, type SetLog, type Strain } from './types'
import { READY } from './workouts'

const today = '2027-03-18' // a Thursday
const find = (id: string) => BUILT_IN.get(id)
let n = 0
/** Each session: days ago, then [exercise, sets, amount, target, weight, effort]. */
type Work = [string, number, number, number?, number?, SetLog['effort']?]
function log(...list: [number, ...Work[]][]): Training {
  const t: Training = { ...EMPTY_TRAINING, sessions: [], sets: [] }
  for (const [ago, ...work] of list) {
    const id = `s${++n}`, at = Date.parse(addDays(today, -ago)) + 36e6
    t.sessions.push({ id, day: addDays(today, -ago), title: 'x', started: at, finished: at + 12e5, ms: 12e5, seen: at, at: 0, items: work.map(([ex, sets, amount, target]) => ({ ex, sets, target: target ?? amount, rest: 30 })) })
    work.forEach(([exercise, sets, amount, , weight, effort], item) => {
      for (let i = 0; i < sets; i++) t.sets.push({ id: `l${++n}`, session: id, exercise, item, at: at + n, weight, effort, [find(exercise)!.unit]: amount })
    })
  }
  return t
}

test('weekly sets: 1 for main muscles, half for helpers, averaged over longer periods', () => {
  const t = log([2, ['pushup', 3, 10]], [20, ['pushup', 9, 10]], [3, ['ham-stretch', 4, 30]])
  expect(weeklySets(t, today, '7 days')).toMatchObject({ chest: 3, triceps: 1.5, quads: 0, hams: 0 })
  expect(weeklySets(t, today, '30 days').chest).toBe(4) // 12 sets over the 3 weeks since the first
  expect(weeklySets(EMPTY_TRAINING, today, 'All time').chest).toBe(0)
})

test('strength needs three sessions and ignores how often', () => {
  const two = strength(log([1, ['pushup', 3, 10]], [4, ['pushup', 3, 10]]), today).chest
  expect([two.sessions, two.score]).toEqual([2, undefined])
  const few = strength(log([1, ['pushup', 1, 20]], [4, ['pushup', 1, 12]], [8, ['pushup', 1, 12]]), today).chest
  const many = strength(log(...Array.from({ length: 12 }, (_, i): [number, Work] => [i, ['pushup', 5, 12]])), today).chest
  expect(few.score).toBeGreaterThan(many.score!)
  expect(few.last).toBe(addDays(today, -1))
  const p = find('pushup')!
  expect(setScore(find('archer-pushup')!, { reps: 10 }, 75)).toBeGreaterThan(setScore(p, { reps: 20 }, 75)!)
  expect(setScore(find('bb-bench')!, { reps: 5, weight: 100 }, 75)).toBeGreaterThan(setScore(find('bb-bench')!, { reps: 5, weight: 60 }, 75)!)
  expect(setScore(find('bb-bench')!, { reps: 5 }, 75)).toBeNull()
  for (const e of LIBRARY) for (const amount of [1, 500]) { const s = setScore(e, { reps: amount, seconds: amount, weight: 500 }, 75); if (s !== null) { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(100) } }
})

test('progress: more reps first, then the harder version or more weight', () => {
  const p = find('knee-pushup')!, yes = () => true
  const next = (t: Training, e = p) => { const x = progress(t, e, 'Beginner', find, yes); return [x.ex.id, x.target, x.weight] }
  expect(next(EMPTY_TRAINING)).toEqual(['knee-pushup', 8, undefined])
  expect(next(log([3, ['knee-pushup', 3, 10]]))).toEqual(['knee-pushup', 11, undefined])
  expect(next(log([3, ['knee-pushup', 3, 10, 10, undefined, 'easy']]))).toEqual(['knee-pushup', 12, undefined])
  expect(next(log([3, ['knee-pushup', 3, 10, 10, undefined, 'hard']]))).toEqual(['knee-pushup', 10, undefined])
  expect(next(log([3, ['knee-pushup', 3, 6, 10]]))).toEqual(['knee-pushup', 8, undefined])
  expect(next(log([3, ['knee-pushup', 3, 20]]))).toEqual(['pushup', 8, undefined])
  expect(next(log([6, ['knee-pushup', 3, 20]], [3, ['pushup', 3, 9]]))).toEqual(['pushup', 10, undefined])
  expect(next(log([3, ['kb-row', 3, 12, 12, 16]]), find('kb-row')!)).toEqual(['kb-row', 10, 18.5])
  expect(progress(log([3, ['knee-pushup', 3, 20]]), p, 'Beginner', find).ex.id).toBe('knee-pushup')
})

test('sessions show up in the rest of the app and the week streak', () => {
  const t = log([1, ['kb-row', 2, 10, 10, 16]], [8, ['squat', 2, 10]], [15, ['squat', 2, 10]], [40, ['squat', 1, 1]])
  const e: Entry[] = sessionEntries(t)
  expect(weeks(e, today, 1)[0]).toMatchObject({ sessions: 1, minutes: 20, volume: 320 })
  expect(weekStreak(e, today)).toBe(3)
  expect(weekStreak(e.slice(1), today)).toBe(2)
  expect(weekStreak([], today)).toBe(0)
  expect(records(t).find((r) => r.ex.id === 'squat')!.set.reps).toBe(10)
  expect(lastTime(t, 'squat').length).toBe(2)
})

test('suggestions fit the equipment and rest what was just trained', () => {
  for (const have of [[], ['kettlebell'], EQUIPMENT_IDS] as Equipment[][]) {
    const w = suggest(EMPTY_TRAINING, READY, today, have)!
    expect(w.items.every((i) => find(i.ex)!.equipment.every((q) => have.includes(q)))).toBe(true)
  }
  const w = suggest(log([0, ['squat', 5, 12], ['glute-bridge', 5, 12]]), READY, today, [])!
  expect(w.focus).not.toBe('Legs')
  expect(suggest(EMPTY_TRAINING, READY, today, [], { muscle: 'calves' })!.items.some((i) => find(i.ex)!.primary.includes('calves'))).toBe(true)
})

test('every plan passes its own check, for all answers', () => {
  const t = log([3, ['pushup', 3, 20], ['squat', 3, 20]], [6, ['glute-bridge', 3, 12]])
  const limits: Strain[][] = [[], ['wrists'], ['knees', 'ankles'], ['back', 'shoulders']]
  for (const days of [1, 2, 3, 4, 5, 6, 7]) for (const minutes of [5, 10, 20, 30, 45, 60]) for (const goal of GOALS) for (const tier of TIERS)
    for (const equipment of [[], ['kettlebell'], EQUIPMENT_IDS] as Equipment[][]) for (const strain of limits) {
      const p: Prefs = { days, minutes, goal, tier, equipment, strain, muscles: days % 2 ? ['glutes'] : [], avoid: ['burpee', 'plank'] }
      const plan = buildPlan(t, LIBRARY, p)
      expect(checkPlan(plan, p, find), JSON.stringify(p)).toEqual([])
    }
})

test('plans follow logged results', () => {
  const p: Prefs = { days: 3, minutes: 30, goal: 'General', tier: 'Beginner', equipment: [], strain: [], muscles: [], avoid: [] }
  const chest = (t: Training) => buildPlan(t, LIBRARY, p)[0].items.find((i) => find(i.ex)!.primary[0] === 'chest')!
  expect(find(chest(EMPTY_TRAINING).ex)!.level).toBeLessThanOrEqual(3)
  expect(chest(log([2, ['pushup', 3, 12]]))).toMatchObject({ ex: 'pushup', target: 13 })
  expect(find(chest(log([2, ['pushup', 3, 20]])).ex)!.level).toBeGreaterThan(5)
})

test('the check catches bad plans', () => {
  const p: Prefs = { days: 2, minutes: 20, goal: 'General', tier: 'Beginner', equipment: [], strain: [], muscles: [], avoid: ['plank'] }
  const good = buildPlan(EMPTY_TRAINING, LIBRARY, p)
  const but = (f: (d: typeof good) => void) => { const c = structuredClone(good); f(c); return checkPlan(c, p, find) }
  expect(but((d) => { d[0].items[0].ex = 'bb-squat' })[0]).toMatch(/equipment/)
  expect(but((d) => { d[0].items[0].ex = 'plank' })[0]).toMatch(/limits/)
  expect(but((d) => { d[0].items[0].ex = 'nope' })[0]).toMatch(/library/)
  expect(but((d) => { d.pop() })[0]).toMatch(/days/)
  expect(but((d) => { d[0].items.forEach((i) => { i.sets = 8 }) }).join()).toMatch(/minutes/)
  expect(but((d) => { d[1] = { ...structuredClone(d[0]), weekday: 1 }; for (const x of d) x.items = [{ ex: 'squat', sets: 5, target: 8, rest: 20 }] }).join()).toMatch(/in a row/)
  expect(checkPlan({ days: 1 }, p, find)).toHaveLength(1)
  const w = fallback(EMPTY_TRAINING, READY, { ...p, strain: ['wrists'] }, today)!
  expect(w.items.every((i) => allowed({ ...p, strain: ['wrists'] })(find(i.ex)!))).toBe(true)
})

test('training data survives storage, and broken records are dropped', () => {
  const t = log([1, ['squat', 2, 10]])
  t.exercises = [{ ...find('squat')!, id: 'own1', name: 'Mine', custom: true }]
  const raw = JSON.parse(JSON.stringify(packTraining(t)))
  const back = readTraining(raw)
  expect(back.skipped).toBe(0)
  expect(back.data.exercises[0]).toMatchObject({ id: 'own1', primary: ['quads', 'glutes'], secondary: ['hams'] })
  expect(back.data.sets).toHaveLength(2)
  raw.sets[0].reps = 'x'; raw.sessions.push({ id: 1 })
  expect(readTraining(raw).skipped).toBe(2)
  expect(readTraining({}).data).toEqual(EMPTY_TRAINING)
})
