import { expect, test } from 'vitest'
import { BUILT_IN, LIBRARY } from './library'
import { MUSCLE_IDS, MUSCLES } from './types'
import { minutesOf, READY } from './workouts'

const find = (id: string) => BUILT_IN.get(id)

test('the library is big enough and every entry is complete', () => {
  expect(LIBRARY.length).toBeGreaterThanOrEqual(60)
  expect(LIBRARY.filter((e) => !e.equipment.length).length).toBeGreaterThanOrEqual(45)
  expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length)
  for (const e of LIBRARY) {
    expect(e.how && e.mistakes && e.primary.length, e.id).toBeTruthy()
    expect(e.level, e.id).toBeGreaterThanOrEqual(1)
    expect(e.level, e.id).toBeLessThanOrEqual(10)
    for (const m of [...e.primary, ...e.secondary]) expect(MUSCLES[m], `${e.id} ${m}`).toBeTruthy()
    expect(e.easier || e.harder, e.id).toBeTruthy()
    for (const [id, way] of [[e.easier, -1], [e.harder, 1]] as const) {
      if (!id) continue
      expect(find(id), `${e.id} > ${id}`).toBeTruthy()
      // Across equipment the levels compare loosely; within bodyweight moves they must hold.
      if (!e.equipment.length && !find(id)!.equipment.length)
        expect(Math.sign(find(id)!.level - e.level) * way, `${e.id} > ${id}`).toBeGreaterThanOrEqual(0)
    }
  }
})

test('every muscle can be trained without equipment', () => {
  for (const m of MUSCLE_IDS) expect(LIBRARY.some((e) => !e.equipment.length && e.kind === 'strength' && e.primary.includes(m)), m).toBe(true)
})

test('ready workouts cover the brief and take as long as they say', () => {
  const free = READY.filter((w) => w.items.every((i) => !find(i.ex)!.equipment.length))
  expect(READY.length).toBeGreaterThanOrEqual(20)
  expect(free.length).toBeGreaterThanOrEqual(15)
  for (const m of [5, 10, 20, 30, 45]) expect(free.some((w) => w.minutes === m), `${m}`).toBe(true)
  for (const w of READY) expect(Math.abs(minutesOf(w.items, find) - w.minutes) / w.minutes, `${w.id} ${minutesOf(w.items, find)}`).toBeLessThanOrEqual(0.2)
  for (const id of ['quiet-20', 'cardio-10']) expect(READY.find((w) => w.id === id)!.items.some((i) => find(i.ex)!.jump)).toBe(false)
})
