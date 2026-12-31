import { describe, expect, it } from 'vitest'
import { dayPercent, goals, logsToday } from './stats'
import { DEFAULT_TARGETS, type Entry } from './types'

const today = '2026-12-31'
const t = { ...DEFAULT_TARGETS, water: 2000, p: 100, sessions: 4 }
const now = Date.parse('2026-12-31T14:00:00Z')
let id = 0
const e = (x: object) => ({ id: String(++id), created: now, text: '', day: today, ...x }) as unknown as Entry
const water = (value: number) => e({ kind: 'metric', metric: 'water', value })
const food = (p: number) => e({ kind: 'food', items: [{ name: 'x', qty: '', known: true, kcal: 0, p, c: 0, f: 0 }] })
const task = (done: boolean) => e({ kind: 'task', title: 'x', pri: 2, hasDue: false, doneAt: done ? Date.parse('2026-12-31T12:00:00Z') : undefined })
const pct = (...list: Entry[]) => dayPercent(goals(list, today, t), logsToday(list, today))

const run = () => e({ kind: 'workout', activity: 'Run' })
const note = () => e({ kind: 'note' })

describe('daily percent', () => {
  it('moves for anything logged', () => {
    expect(pct()).toBe(0)
    const others = [note(), e({ kind: 'event', day: '2027-04-08' }), e({ kind: 'metric', metric: 'weight', value: 73 }), food(0), task(false)]
    for (const x of others) expect(pct(x), x.kind).toBe(5)
    expect(others.map((_, i) => pct(...others.slice(0, i + 1)))).toEqual([5, 10, 14, 19, 23])
  })
  it('moves more for amounts that count towards a goal', () => {
    expect(goals([water(750)], today, t)[0]).toMatchObject({ share: 0.375, done: false })
    expect(pct(water(750))).toBe(14)
    expect(pct(water(750), food(50))).toBe(29)
    expect(pct(run())).toBe(29)
  })
  it('ends at 100 exactly when every goal is done', () => {
    const rest = [food(100), run(), task(true)]
    expect(pct(...rest)).toBeLessThan(100)
    expect(pct(...rest, water(1990))).toBe(99)
    expect(pct(...rest, water(2000))).toBe(100)
    expect(pct(...Array.from({ length: 200 }, note))).toBe(99)
  })
  it('starts over each day', () => {
    expect(pct({ ...note(), created: now - 864e5, day: '2026-12-30' })).toBe(0)
  })
})
