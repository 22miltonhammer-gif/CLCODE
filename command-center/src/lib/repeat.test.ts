import { expect, it } from 'vitest'
import { runs, needed, oftenLabel, readHabits, habitsToday, type Habit } from './habits'
import { parse } from './parse'
import { dueDay, hits, nextOn, occurrenceDay, ruleLabel, scheduled, upcoming, type Repeating } from './repeat'
import { dayPercent, goals, queue } from './stats'
import { addDays } from './time'
import { DEFAULT_TARGETS, type Entry } from './types'
import { adviceOf, progressOf, readWeightGoal, type WeightGoal } from './weight'

// Wednesday 17 March 2027, 14:30 CET
const now = Date.parse('2027-03-17T13:30:00Z'), today = '2027-03-17'
const d = (s: string) => parse(s, now)!.draft as any

it.each([
  ['todo laundry every sunday', 'task', 'Laundry', '2027-03-21', 'Every Sun'],
  ['gym Mon Wed Fri', 'event', 'Gym', today, 'Every Mon, Wed and Fri'],
  ['gym mon wed fri 18:00', 'event', 'Gym', today, 'Every Mon, Wed and Fri'],
  ['yoga every wednesday at 9:00', 'event', 'Yoga', '2027-03-24', 'Every Wed'],
  ['pay rent every month on the 1st', 'task', 'Pay rent', '2027-04-01', 'Every month on the 1st'],
  ['rent on the 31st of every month', 'task', 'Rent', '2027-03-31', 'Every month on the 31st'],
  ['todo water plants every 3 days', 'task', 'Water plants', today, 'Every 3 days'],
  ['take out trash every other friday', 'task', 'Take out trash', '2027-03-19', 'Every 2 weeks on Fri'],
  ['team meeting every 2 weeks on friday 10:00', 'event', 'Team meeting', '2027-03-19', 'Every 2 weeks on Fri'],
  ['mom birthday every 5 may', 'event', 'Mom birthday', '2027-05-05', 'Every year on 5 May'],
  ['mom birthday 5 may every year', 'event', 'Mom birthday', '2027-05-05', 'Every year on 5 May'],
  ['call mom every sunday at 18:00', 'task', 'Call mom', '2027-03-21', 'Every Sun'],
  ['take creatine every day', 'task', 'Take creatine', today, 'Every day'],
  ['standup every weekday 9:15', 'event', 'Standup', '2027-03-18', 'Every weekday'],
  ['standup every mon-fri 9:15', 'event', 'Standup', '2027-03-18', 'Every weekday'],
  ['football on tuesdays and thursdays 19:00-20:30', 'event', 'Football', '2027-03-18', 'Every Tue and Thu'],
  ['walk the dog every morning', 'task', 'Walk the dog', today, 'Every day'],
  ['report weekly', 'task', 'Report', today, 'Every Wed'],
  ['dentist 5 april every 6 months', 'event', 'Dentist', '2027-04-05', 'Every 6 months on the 5th'],
  ['yoga every monday starting 1 april', 'event', 'Yoga', '2027-04-05', 'Every Mon'],
  ['yoga every monday until 30 june at 18:00', 'event', 'Yoga', '2027-03-22', 'Every Mon, until 30 Jun'],
])('%s', (text, kind, title, day, label) => {
  const e = d(text)
  expect({ kind: e.kind, title: e.title, day: e.day, label: ruleLabel(e.repeat) }).toEqual({ kind, title, day, label })
  // What the label says can be typed back.
  const back = parse(`x ${label.toLowerCase()}`, now, kind as 'task')!.draft as any
  expect(ruleLabel(back.repeat)).toBe(label)
})
it('leaves one-off lines and logs alone', () => {
  for (const s of ['send weekly report tomorrow', 'trip sat and sun', 'meeting friday 10:00', 'felt tired every day', 'had 2 eggs', 'sunday roast', 'first monday of every month team lunch', 'sat down with Anna'])
    expect(d(s).repeat, s).toBeUndefined()
  expect(parse('todo invoice first monday of every month', now)!.warning).toContain('can’t repeat')
  expect(d('football every tuesday 19:00-20:30')).toMatchObject({ time: '19:00', end: '20:30' })
})

const task = (text: string, more = {}) => ({ ...d(text), id: 't', created: now, ...more }) as Repeating
it('finds dates', () => {
  const m = task('todo x on the 31st of every month')
  expect(nextOn(m, '2027-04-01')).toBe('2027-04-30')
  expect(nextOn(m, '2028-02-01')).toBe('2028-02-29')
  expect(nextOn(m, '2027-05-01')).toBe('2027-05-31')
  const two = task('todo x every other friday')
  expect([0, 7, 14].map((n) => hits(two.repeat, addDays('2027-03-19', n)))).toEqual([true, false, true])
  expect(nextOn({ ...two, skip: ['2027-04-02'] }, '2027-03-20')).toBe('2027-04-16')
  const end = task('todo x every day until 20 march')
  expect(nextOn(end, '2027-03-21')).toBeUndefined()
  // Clock changes on 28 March.
  expect(nextOn(task('todo x every sunday'), '2027-03-22')).toBe('2027-03-28')
})
it('keeps one open date of a missed task', () => {
  const t = task('todo x every day', { day: '2027-03-10' })
  expect(dueDay(t, today)).toBe(today)
  const w = task('todo x every sunday', { day: '2027-03-07', repeat: { every: 1, unit: 'week', days: [6], from: '2027-03-07' } })
  expect(dueDay(w, today)).toBe('2027-03-14')
  const q = queue([t, w], today).open
  expect(q.map((x) => [x.id, x.day])).toEqual([['t@2027-03-17', today], ['t@2027-03-14', '2027-03-14']])
  expect(scheduled([t], '2027-03-08', '2027-03-19', today).map((e) => e.day)).toEqual(['2027-03-17', '2027-03-18', '2027-03-19'])
  expect(upcoming([t, w], '2027-03-22', today).map((e) => occurrenceDay(e.id))).toEqual(['2027-03-22', '2027-03-28'])
})

const tick = (habit: string, day: string) => ({ id: habit + day, kind: 'habit', habit, title: 'x', text: 'x', day, created: 1 }) as Entry
it('habits', () => {
  const daily: Habit = { id: 'a', name: 'Read', days: [0, 1, 2, 3, 4, 5, 6] }
  const week: Habit = { id: 'b', name: 'Run', days: [0, 2, 4] }
  const three: Habit = { ...daily, id: 'c', perWeek: 3 }
  const set = (...l: string[]) => new Set(l.map((x) => `2027-03-${x}`))
  expect(runs(daily, set('12', '14', '15', '16'), today)).toMatchObject({ current: 3, best: 3, total: 4 })
  expect(runs(daily, set('10', '11', '12', '13', '15'), today)).toMatchObject({ current: 0, best: 4 })
  expect(runs(week, set('10', '12', '15'), today).current).toBe(3) // the days between don't count
  expect(runs(three, set('01', '02', '03', '08', '09', '14', '15'), today)).toMatchObject({ current: 2, best: 2 })
  expect([needed(week, set(), today), needed(week, set(), '2027-03-18')]).toEqual([true, false])
  // Wednesday leaves five days for three.
  expect([needed(three, set(), today), needed(three, set(), '2027-03-19'), needed(three, set('15', '16'), '2027-03-20')]).toEqual([false, true, false])
  expect([oftenLabel(daily), oftenLabel(week), oftenLabel(three)]).toEqual(['Every day', 'Mon, Wed, Fri', '3 times a week'])
  const entries = [tick('a', today)]
  expect(habitsToday([daily, week, three], entries, today)).toEqual({ goal: 2, done: 1 })
  expect(goals(entries, today, DEFAULT_TARGETS)).toHaveLength(4)
  const g = goals(entries, today, DEFAULT_TARGETS, { goal: 2, done: 1 })
  expect(g.at(-1)).toEqual({ label: 'Habits', share: 0.5, done: false })
  expect(dayPercent(g, 1)).toBeLessThan(100)
  expect(readHabits([{ id: 'a', name: ' Read ', days: [0, 9] }, { id: 'a', name: 'twice' }, null, { id: 'b' }])).toEqual([{ id: 'a', name: 'Read', days: [0] }])
})

const weigh = (day: string, value: number) => ({ id: `w${day}`, kind: 'metric', metric: 'weight', text: '', day, value, created: 1 }) as Entry
const ate = (day: string, kcal: number) => ({ id: `f${day}`, kind: 'food', text: '', day, created: 1, items: [{ name: 'x', qty: '', known: true, kcal, p: 0, c: 0, f: 0 }] }) as Entry
it('weight goal', () => {
  const goal: WeightGoal = { target: 75, start: 80, from: '2027-02-20', pace: 0.5 }
  const last = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
  // Half a kilo a week down to 78.
  const down = last(21).map((day, i) => weigh(day, 78 + (20 - i) / 14))
  const p = progressOf(goal, down, today)
  expect(p).toMatchObject({ state: 'moving', current: 78, left: 3, done: 2, share: 0.4, eta: addDays(today, 42), planned: addDays(today, 42) })
  expect(p.trend!.perWeek).toBeCloseTo(-0.5)
  expect(progressOf(goal, last(21).map((x, i) => weigh(x, 78 + i / 14)), today)).toMatchObject({ state: 'away', eta: undefined })
  expect(progressOf(goal, last(21).map((x) => weigh(x, 78)), today).state).toBe('holding')
  expect(progressOf(goal, last(5).map((x) => weigh(x, 78)), today)).toMatchObject({ state: 'early', trend: null })
  expect(progressOf(goal, [weigh(today, 74.8)], today)).toMatchObject({ state: 'reached', share: 1, left: 0 })
  expect(progressOf({ ...goal, target: 85 }, [weigh(today, 82)], today)).toMatchObject({ left: 3, share: 0.4 })
  // Losing half a kilo a week on 2000 kcal means about 2550 holds the weight.
  const food = last(20).slice(0, 19).map((x) => ate(x, 2000))
  expect(adviceOf(goal, [...down, ...food], today)).toMatchObject({ kcal: 2000, holds: 2550, days: 19, floor: false })
  expect(adviceOf({ ...goal, pace: 0.75 }, [...down, ...last(20).map((x) => ate(x, 1300))], today)).toMatchObject({ kcal: 1500, floor: true })
  expect(adviceOf(goal, down, today)).toEqual({ missing: 'food', days: 0 })
  expect(adviceOf(goal, food, today)).toMatchObject({ missing: 'weight' })
  expect(readWeightGoal({ ...goal, x: 1 })).toEqual(goal)
  expect(readWeightGoal({ ...goal, pace: 3 })).toBeNull()
})
