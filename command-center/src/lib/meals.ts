import { sumMacros } from './parse'
import { mealsOn } from './stats'
import { addDays, zoned, type Day } from './time'
import type { Draft, Entry, Food, FoodItem } from './types'

/** A meal kept to log again. */
export type Meal = { id: string; name: string; text: string; items: FoodItem[] }

export const nameMeal = (e: Pick<Food, 'items'>) => e.items.map((i) => i.name).join(', ').slice(0, 40)
export const aboutMeal = (items: FoodItem[]) => { const t = sumMacros(items); return `${Math.round(t.kcal).toLocaleString('en-GB')} kcal, ${Math.round(t.p)} g protein` }

/** The line without words that tie it to a day or time. */
const plain = (t: string) => t.replace(/\b(?:yesterday|today|tonight|this morning)\b|\b(?:at\s+)?\d{1,2}:\d{2}\b/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim() || t

/** The same food again. Eaten now if it's for today, unless it had an earlier time. */
export function again(m: Pick<Meal, 'text' | 'items'> & { time?: string }, day: Day, now: number): Draft {
  const z = zoned(now)
  const time = day !== z.day ? m.time : m.time && m.time < z.time ? m.time : z.time
  return { kind: 'food', text: plain(m.text), items: m.items, day, ...(time && { time }) }
}

/** The meal a line is the name of. */
export const namedMeal = (meals: Meal[], line: string) => {
  const key = line.trim().toLowerCase()
  return key ? meals.find((m) => m.name.toLowerCase() === key) : undefined
}

/** Days before `day` with food, newest first. */
export function earlierMeals(entries: Entry[], day: Day, max = 6): { day: Day; meals: Food[] }[] {
  const out: { day: Day; meals: Food[] }[] = []
  for (let i = 1; i <= 21 && out.length < max; i++) {
    const meals = mealsOn(entries, addDays(day, -i))
    if (meals.length) out.push({ day: addDays(day, -i), meals })
  }
  return out
}

/** What was logged at least twice in two months, most often first. */
export function usualMeals(entries: Entry[], today: Day, saved: Meal[]): { meal: Food; times: number }[] {
  const from = addDays(today, -60), known = new Set(saved.map((m) => m.text.toLowerCase()))
  const count = new Map<string, { meal: Food; times: number }>()
  for (const e of entries) {
    if (e.kind !== 'food' || e.day < from || e.day > today || !e.items.some((i) => i.known)) continue
    const key = e.text.trim().toLowerCase()
    if (known.has(key)) continue
    const seen = count.get(key)
    if (!seen) count.set(key, { meal: e, times: 1 })
    else { seen.times++; if (e.created > seen.meal.created) seen.meal = e }
  }
  return [...count.values()].filter((x) => x.times > 1).sort((a, b) => b.times - a.times || b.meal.created - a.meal.created).slice(0, 6)
}

const str = (v: unknown): v is string => typeof v === 'string'
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
export const isItem = (i: Partial<FoodItem> | null): i is FoodItem =>
  !!i && typeof i === 'object' && str(i.name) && str(i.qty) && typeof i.known === 'boolean' && [i.kcal, i.p, i.c, i.f].every(num) && (i.water === undefined || num(i.water))
export function readMeals(data: unknown): Meal[] {
  if (!Array.isArray(data)) return []
  const seen = new Set<string>()
  return (data as Partial<Meal>[]).flatMap((m) => {
    if (!m || !str(m.id) || !m.id || seen.has(m.id) || !str(m.name) || !m.name.trim() || !str(m.text) || !Array.isArray(m.items) || !m.items.length || !m.items.every(isItem)) return []
    seen.add(m.id)
    return [{ id: m.id, name: m.name.trim().slice(0, 40), text: m.text, items: m.items }]
  })
}
