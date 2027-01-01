import { expect, test } from 'vitest'
import { focusEntry, isOver, leftOf, pause, readFocus, resume, startAt, workedOf } from './focus'
import { lineOf, movedTo, place, resized } from './line'
import { again, earlierMeals, namedMeal, readMeals, usualMeals } from './meals'
import { focusTopic, parse } from './parse'
import { patterns, remarks, reviewWeek, weekOf } from './review'
import { search } from './search'
import { streaks } from './stats'
import { addDays } from './time'
import { DEFAULT_TARGETS, type Entry, type Event, type Task } from './types'

const now = Date.parse('2027-03-17T12:00:00Z'), today = '2027-03-17' // a Wednesday, 13:00
const read = (t: string, at = now) => parse(t, at)?.draft
let n = 0
const entry = (x: object): Entry => ({ id: `e${n++}`, text: '', created: n, day: today, ...x }) as Entry
const note = (day: string) => entry({ kind: 'note', title: 'x', day })
const metric = (name: string, value: number, day = today) => entry({ kind: 'metric', metric: name, value, day, text: `${name} ${value}` })
const food = (text: string, day = today, time?: string) => entry({ ...read(text), day, time })

test('mood, energy and focus can be typed', () => {
  expect(read('mood 4')).toMatchObject({ kind: 'metric', metric: 'mood', value: 4 })
  expect(read('Energy: 2/5')).toMatchObject({ metric: 'energy', value: 2 })
  expect(read('mood 3 yesterday')).toMatchObject({ metric: 'mood', value: 3, day: '2027-03-16' })
  expect(read('mood 9')?.kind).not.toBe('metric')
  expect(read('focus 25')).toMatchObject({ metric: 'focus', value: 25 })
  expect(read('focused for 1.5h on tax return')).toMatchObject({ metric: 'focus', value: 90, text: 'focused for 1.5h on tax return' })
  expect(read('focus 45m thesis yesterday')).toMatchObject({ metric: 'focus', value: 45, day: '2027-03-16' })
  expect(focusTopic('focused for 1.5h on tax return')).toBe('Tax return')
  expect(focusTopic('focus 25m')).toBe('')
  expect(read('focus on taxes')?.kind).toBe('note')
  // What was understood before still is.
  expect(read('weight 78kg')).toMatchObject({ metric: 'weight' })
  expect(read('2 eggs')?.kind).toBe('food')
})

test('rest days keep a streak alive, within the week', () => {
  const on = (...d: number[]) => d.map((x) => note(addDays(today, -x)))
  expect(streaks(on(0, 1, 2), today)).toEqual({ current: 3, best: 3 })
  expect(streaks(on(1, 2, 3), today).current).toBe(3) // today isn't over yet
  expect(streaks(on(2, 3), today).current).toBe(0)
  expect(streaks(on(2, 3), today, 1).current).toBe(2)
  // Mon 15, Wed 17: Tuesday was missed.
  expect(streaks(on(0, 2), today, 1)).toEqual({ current: 2, best: 2 })
  expect(streaks(on(0, 2), today)).toEqual({ current: 1, best: 1 })
  // Two missed in one week is one too many, but one in each of two weeks is fine (Sun 14 and Mon 15).
  expect(streaks(on(4, 7), today, 1).best).toBe(1)
  expect(streaks(on(1, 4), today, 1).best).toBe(2)
  expect(streaks([], today, 2)).toEqual({ current: 0, best: 0 })
  expect(streaks([note('2027-05-01')], today)).toEqual({ current: 0, best: 0 })
})

test('a focus timer survives pausing and closing', () => {
  let f = startAt(now, 25, ' Write report ')
  expect(f).toMatchObject({ topic: 'Write report' })
  const min = 6e4
  f = pause(f, now + 10 * min)
  expect(leftOf(f, now + 60 * min)).toBe(15 * min)
  expect(isOver(f, now + 90 * min)).toBe(false)
  f = resume(f, now + 60 * min)
  expect(workedOf(f, now + 65 * min)).toBe(15)
  expect(focusEntry(startAt(now, 25), now + 3e4)).toBeNull()
  const late = focusEntry(f, now + 600 * min)!
  expect(late).toMatchObject({ value: 25, time: '14:15', text: 'focus 25m Write report', id: `focus-${now}` })
  expect(read(late.text)).toMatchObject({ metric: 'focus', value: 25 })
  expect(readFocus(JSON.parse(JSON.stringify(f)))).toEqual(f)
  expect(readFocus({ started: 1 })).toBeNull()
  expect(readFocus(null)).toBeNull()
})

test('saved and earlier meals', () => {
  const eggs = food('2 eggs', '2027-03-16', '19:30')
  const list = [eggs, food('2 Eggs', '2027-03-10'), food('pizza', '2027-03-12')]
  expect(earlierMeals(list, today).map((d) => d.day)).toEqual(['2027-03-16', '2027-03-12', '2027-03-10'])
  expect(usualMeals(list, today, [])).toMatchObject([{ times: 2, meal: { id: eggs.kind === 'food' ? list[1].id : '' } }])
  const meal = { id: 'm', name: 'Eggs', text: '2 eggs', items: eggs.kind === 'food' ? eggs.items : [] }
  expect(usualMeals(list, today, [meal])).toEqual([])
  expect(namedMeal([meal], ' eggs ')).toBe(meal)
  expect(namedMeal([meal], '')).toBeUndefined()
  // Last night's dinner isn't eaten in the future.
  expect(again({ ...meal, time: '19:30' }, today, now)).toMatchObject({ day: today, time: '13:00' })
  expect(again({ ...meal, time: '08:30' }, today, now)).toMatchObject({ time: '08:30' })
  expect(again({ ...meal, time: '19:30' }, '2027-03-15', now)).toMatchObject({ day: '2027-03-15', time: '19:30' })
  expect(readMeals(JSON.parse(JSON.stringify([meal, meal, null, { id: 'x' }, { ...meal, id: 'y', items: [] }])))).toEqual([meal])
})

test('search looks everywhere and needs every word', () => {
  const list = [food('2 eggs and avocado'), entry({ kind: 'task', title: 'Call Zoë', text: 'todo call Zoë', pri: 2, hasDue: false, steps: [{ title: 'Find number' }] }), food('pizza', '2027-03-20')]
  expect(search(list, 'egg avo')).toEqual([list[0]])
  expect(search(list, 'zoe')).toEqual([list[1]])
  expect(search(list, 'number')).toEqual([list[1]])
  expect(search(list, '20 mar')).toEqual([list[2]])
  expect(search(list, '', 'food').map((e) => e.id)).toEqual([list[2].id, list[0].id])
  expect(search(list, ' ')).toEqual([])
})

test('a plan made or moved by hand reads back the same when typed', () => {
  const events: Partial<Event>[] = [
    { title: 'Meeting', day: '2027-03-19', time: '14:00', end: '15:30' }, { title: 'Dentist', day: '2027-12-24' },
    { title: 'Tax return', day: '2027-04-30', deadline: true }, { title: 'Yoga', day: '2027-03-22', time: '18:00', repeat: { every: 1, unit: 'week', from: '2027-03-22', days: [0] } },
    { title: 'Gym', day: '2027-03-18', time: '07:00', end: '08:00', repeat: { every: 1, unit: 'day', from: '2027-03-18' } },
    { title: 'Rent', day: '2027-04-01', repeat: { every: 1, unit: 'month', from: '2027-04-01' } },
  ]
  for (const e of events) expect(read(lineOf({ kind: 'event', ...e } as Event)), lineOf({ kind: 'event', ...e } as Event)).toMatchObject({ kind: 'event', ...e })
  for (const pri of [1, 2, 3] as const) expect(read(lineOf({ kind: 'task', title: 'Send invoice', day: '2027-03-19', time: '09:00', pri } as Task))).toMatchObject({ kind: 'task', title: 'Send invoice', day: '2027-03-19', time: '09:00', pri, hasDue: true })
  const e = entry({ kind: 'event', title: 'Meeting', day: today, time: '14:00', end: '15:30' }) as Event
  expect(movedTo(e, '2027-03-18', '23:00')).toMatchObject({ id: e.id, day: '2027-03-18', time: '23:00', end: '00:30' })
  expect(movedTo(e, '2027-03-18')).toMatchObject({ time: '14:00', end: '15:30' })
  expect(read(resized(e, '16:15').text)).toMatchObject({ time: '14:00', end: '16:15' })
})

test('overlapping events stand side by side', () => {
  const e = (time: string, end?: string) => ({ kind: 'event', time, end })
  const p = place([e('09:00', '11:00'), e('10:00', '12:00'), e('11:00', '11:30'), e('13:00'), e('23:50'), e('22:00', '01:00')])
  expect(p.map((x) => [x.from, x.to, x.lane, x.lanes])).toEqual([[540, 660, 0, 2], [600, 720, 1, 2], [660, 690, 0, 2], [780, 840, 0, 1], [1320, 1440, 0, 2], [1410, 1440, 1, 2]])
  expect(place([{ kind: 'event' }])).toEqual([])
})

test('the weekly review adds up and stays honest', () => {
  const start = '2027-03-08', w = (list: Entry[], s = start) => weekOf(list, DEFAULT_TARGETS, [{ id: 'h', name: 'Read', days: [0, 1, 2, 3, 4, 5, 6] }], s, today)
  const empty = w([])
  expect(empty).toMatchObject({ logged: 0, kcal: undefined, workouts: 0, over: true, weight: undefined, best: undefined })
  expect(remarks(empty, empty, DEFAULT_TARGETS)).toEqual({ good: [], next: ['Read: 0 of 7. If it keeps slipping, make it smaller or pick fewer days.'] })
  const list = [
    ...[0, 1, 2, 3].map((i) => entry({ kind: 'food', day: addDays(start, i), items: [{ name: 'x', qty: '', known: true, kcal: 2000, p: 130, c: 1, f: 1 }] })),
    ...[0, 2, 4, 5].map((i) => entry({ kind: 'workout', activity: 'Run', minutes: 30, day: addDays(start, i) })),
    metric('weight', 80, '2027-03-02'), metric('weight', 79, '2027-03-13'), metric('mood', 4, '2027-03-09'), metric('focus', 50, start), metric('focus', 25, start),
  ]
  const full = w(list)
  expect(full).toMatchObject({ kcal: 2000, proteinDays: 4, workouts: 4, minutes: 120, weight: { from: 80, to: 79 }, mood: 4, focus: 75, best: start })
  expect(remarks(full, empty, DEFAULT_TARGETS).good.join()).toMatch(/trained 4 times.*Protein goal reached on 4 of 4.*1 h 15 of focused/)
  expect(w(list, '2027-03-15')).toMatchObject({ over: false, days: 3 })
  expect(reviewWeek(today)).toBe('2027-03-08')
  expect(reviewWeek('2027-03-21')).toBe('2027-03-15')
})

test('patterns need enough days and a clear difference', () => {
  const days = Array.from({ length: 12 }, (_, i) => addDays(today, -i))
  const list = days.flatMap((d, i) => [metric('mood', i % 2 ? 2 : 4, d), ...(i % 2 ? [] : [entry({ kind: 'workout', activity: 'Run', day: d })])])
  expect(patterns(list, DEFAULT_TARGETS, [], today)).toMatchObject([{ text: 'Mood is higher on days you train', with: 4, without: 2, days: [6, 6] }])
  expect(patterns(list.slice(0, 9), DEFAULT_TARGETS, [], today)).toEqual([])
})
