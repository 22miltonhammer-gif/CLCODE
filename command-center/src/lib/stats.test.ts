import { describe, expect, it } from 'vitest'
import { dayPercent, goals } from './stats'
import { DEFAULT_TARGETS, type Entry } from './types'

const today = '2026-12-31'
const t = { ...DEFAULT_TARGETS, water: 2000, p: 100, sessions: 4 }
let id = 0
const e = (x: object) => ({ id: String(++id), created: id, text: '', day: today, ...x }) as unknown as Entry
const water = (value: number) => e({ kind: 'metric', metric: 'water', value })
const food = (p: number) => e({ kind: 'food', items: [{ name: 'x', qty: '', known: true, kcal: 0, p, c: 0, f: 0 }] })
const task = (done: boolean) => e({ kind: 'task', title: 'x', pri: 2, hasDue: false, doneAt: done ? Date.parse('2026-12-31T12:00:00Z') : undefined })
const pct = (...list: Entry[]) => dayPercent(goals(list, today, t))

describe('daily percent', () => {
  it('moves with every amount logged', () => {
    expect(pct()).toBe(0)
    expect(goals([water(750)], today, t)[0]).toMatchObject({ share: 0.375, done: false })
    expect(pct(water(750))).toBe(9)
    expect(pct(water(750), food(50))).toBe(22)
    expect(pct(task(true), task(false))).toBe(13)
    expect(pct(e({ kind: 'workout', activity: 'Run' }))).toBe(25)
  })
  it('caps each goal and only says 100 when all are done', () => {
    expect(pct(water(9000))).toBe(25)
    const rest = [food(100), e({ kind: 'workout', activity: 'Run' }), task(true)]
    expect(pct(...rest, water(1990))).toBe(99)
    expect(pct(...rest, water(2000))).toBe(100)
    expect(pct(water(5))).toBe(1)
  })
})
