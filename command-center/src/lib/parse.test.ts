import { describe, expect, it } from 'vitest'
import { parse, sumMacros } from './parse'
import { addDays, dayOf, toEpoch, zoned, zoneLabel } from './time'

// Thursday 31 December 2026, 15:00 CET
const now = Date.parse('2026-12-31T14:00:00Z')
const p = (s: string) => parse(s, now)!
const d = (s: string) => p(s).draft as any
const macros = (s: string) => sumMacros(d(s).items)

describe('time', () => {
  it('uses Central European wall time', () => {
    expect(zoned(now)).toEqual({ day: '2026-12-31', time: '15:00', sec: '00' })
    expect(dayOf(Date.parse('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(zoneLabel(now)).toBe('CET')
    expect(zoneLabel(Date.parse('2027-07-01T12:00:00Z'))).toBe('CEST')
    expect(toEpoch('2027-07-01', '14:00')).toBe(Date.parse('2027-07-01T12:00:00Z'))
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })
})

describe('examples from the brief', () => {
  it('food', () => {
    const e = d('300ml milk, 2 eggs, 30g whey')
    expect(e.kind).toBe('food')
    expect(e.items).toHaveLength(3)
    expect(macros('300ml milk, 2 eggs, 30g whey')).toMatchObject({ kcal: 192 + 157 + 120 })
    expect(macros('300ml milk, 2 eggs, 30g whey').p).toBeCloseTo(47.8, 1)
  })
  it('workouts', () => {
    expect(d('leg workout 50m')).toMatchObject({ kind: 'workout', activity: 'Legs', minutes: 50 })
    expect(d('5k run 22m')).toMatchObject({ kind: 'workout', activity: 'Run', km: 5, minutes: 22 })
  })
  it('calendar', () => {
    expect(d('meeting tomorrow at 14:00')).toMatchObject({ kind: 'event', title: 'Meeting', day: '2027-01-01', time: '14:00' })
    expect(d('return flight jan 8 10am')).toMatchObject({ kind: 'event', title: 'Return flight', day: '2027-01-08', time: '10:00' })
  })
  it('tasks', () => expect(d('todo update crm client fields')).toMatchObject({ kind: 'task', title: 'Update crm client fields', pri: 2 }))
  it('metrics', () => {
    expect(d('weight 78.2kg')).toMatchObject({ kind: 'metric', metric: 'weight', value: 78.2 })
    expect(d('hrv 84')).toMatchObject({ kind: 'metric', metric: 'hrv', value: 84 })
  })
})

describe('routing', () => {
  const cases: [string, string][] = [
    ['banana', 'food'], ['1/2 avocado', 'food'], ['1,5l water', 'metric'], ['drank 2 glasses water', 'metric'], ['water 500ml', 'metric'], ['lasagna 600kcal 35p 60c 22f', 'food'],
    ['200g chicken 150g rice', 'food'], ['2 eggs at 8am', 'food'], ['1.5 cups oats', 'food'], ['had 2 eggs yesterday', 'food'],
    ['buy milk', 'task'], ['call mom tomorrow', 'task'], ['review 2 contracts', 'task'],
    ['lunch with Anna tomorrow 12:30', 'event'], ['gym at 18:00', 'event'], ['run tomorrow 7am', 'event'],
    ['coffee with Anna friday', 'event'], ['tax deadline 15 march', 'event'], ['review meeting tomorrow 14:00', 'event'],
    ['bench 4x8 80kg', 'workout'], ['5k run 22:30', 'workout'], ['push day', 'workout'], ['swim 1000m', 'workout'],
    ['weight training 45m', 'workout'], ['run at 7am', 'workout'],
    ['78.2kg', 'metric'], ['sleep 7h30', 'metric'], ['10,400 steps', 'metric'], ['weight 78kg yesterday', 'metric'],
    ['felt sharp this morning', 'note'], ['back in the office', 'note'],
  ]
  it.each(cases)('%s -> %s', (s, kind) => expect(d(s).kind).toBe(kind))
})

describe('details', () => {
  it('quantities', () => {
    expect(macros('1,5l milk').kcal).toBe(960)
    expect(macros('1/2 avocado').kcal).toBe(120)
    expect(macros('200g chicken 150g rice').kcal).toBe(525)
    expect(macros('3 egg whites').kcal).toBe(51)
    expect(macros('1 scoop whey').p).toBe(24)
    expect(macros('30g protein powder').p).toBe(24)
    expect(macros('2 slices bread').kcal).toBe(186)
    expect(macros('1 cup rice').kcal).toBe(208)
    expect(macros('2 tbsp peanut butter').kcal).toBe(176)
  })
  it('typed macros win, and calories are derived when missing', () => {
    expect(macros('lasagna 600kcal, 35p, 60c, 22f')).toEqual({ kcal: 600, p: 35, c: 60, f: 22 })
    expect(d('lasagna 600kcal, 35p, 60c, 22f').items[0].name).toBe('Lasagna')
    expect(macros('shake 40p 10c').kcal).toBe(200)
  })
  it('flags food it does not know', () => {
    const r = p('200g chicken, 2 zorblax')
    expect(r.draft.kind).toBe('food')
    expect(r.warning).toMatch(/Zorblax/)
  })
  it('dates and times', () => {
    expect(d('meeting at 9:00')).toMatchObject({ day: '2027-01-01', time: '09:00' })
    expect(d('meeting at 16')).toMatchObject({ day: '2026-12-31', time: '16:00' })
    expect(d('sync monday 14:00-15:30')).toMatchObject({ title: 'Sync', day: '2027-01-04', time: '14:00', end: '15:30' })
    expect(d('demo friday 2-3pm')).toMatchObject({ day: '2027-01-01', time: '14:00', end: '15:00' })
    expect(d('dentist 8/1 9:15')).toMatchObject({ day: '2027-01-08', time: '09:15' })
    expect(d('dentist 12.02.2027 at 9:15')).toMatchObject({ day: '2027-02-12' })
    expect(d('meeting in 2 hours')).toMatchObject({ day: '2026-12-31', time: '17:00' })
    expect(d('meeting in 10 hours')).toMatchObject({ day: '2027-01-01', time: '01:00' })
    expect(d('tax deadline 15 march')).toMatchObject({ day: '2027-03-15', deadline: true, title: 'Tax deadline' })
    expect(d('meeting feb 30').day).not.toBe('2027-02-30')
    expect(d('had 2 eggs yesterday').day).toBe('2026-12-30')
  })
  it('tasks', () => {
    expect(d('todo send invoice by friday p1')).toMatchObject({ title: 'Send invoice', pri: 1, day: '2027-01-01', hasDue: true })
    expect(d('todo ship !!')).toMatchObject({ title: 'Ship', pri: 1 })
  })
  it('workout numbers', () => {
    expect(d('bench 4x8 80kg')).toMatchObject({ activity: 'Bench', sets: 4, reps: 8, load: 80 })
    expect(d('5k run 22:30').minutes).toBe(22.5)
    expect(p('5k run 22m').summary).toBe('Run, 5 km, 22 min, 4:24/km')
    expect(d('ride 1h 20m').minutes).toBe(80)
    expect(d('swim 1000m')).toMatchObject({ km: 1 })
    expect(d('run at 7am')).toMatchObject({ day: '2026-12-31', time: '07:00' })
  })
  it('metrics', () => {
    expect(d('sleep 7h30').value).toBe(7.5)
    expect(d('10,400 steps').value).toBe(10400)
    expect(d('10k steps').value).toBe(10000)
    expect(d('1,5l water')).toMatchObject({ metric: 'water', value: 1500 })
    expect(d('drank 2 glasses water').value).toBe(500)
    expect(d('water 750').value).toBe(750)
    expect(d('200g chicken, 500ml water').items[1].water).toBe(500)
    expect(d('weight 78kg yesterday').day).toBe('2026-12-30')
  })
  it('respects a category picked by hand', () => {
    expect(parse('buy milk', now, 'note')!.draft.kind).toBe('note')
    expect(parse('stairs 20m', now, 'workout')!.draft).toMatchObject({ activity: 'Workout', minutes: 20 })
    expect(parse('', now)).toBeNull()
  })
})
