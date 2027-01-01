import { perWeek, ticks, type Habit } from './habits'
import { minutesLabel } from './parse'
import { series, statsFor } from './stats'
import { addDays, startOfWeek, weekday, type Day } from './time'
import type { Entry, MetricName, Targets } from './types'

const mean = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : undefined)
const n0 = (v: number) => Math.round(v).toLocaleString('en-GB')
const some = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export type Week = ReturnType<typeof weekOf>
/** One week in numbers. Averages only count days that have something logged for them. */
export function weekOf(entries: Entry[], targets: Targets, habits: Habit[], start: Day, today: Day) {
  const end = addDays(start, 6)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= today)
  const s = days.map((d) => statsFor(entries, d))
  const sum = (f: (x: (typeof s)[number]) => number) => s.reduce((a, x) => a + f(x), 0)
  const fed = s.filter((x) => x.macros.kcal > 0)
  const felt = (m: MetricName) => mean(series(entries, m).filter((e) => e.day >= start && e.day <= end).map((e) => e.value))
  const weights = series(entries, 'weight')
  const before = weights.filter((w) => w.day < start).at(-1), last = weights.filter((w) => w.day >= start && w.day <= end).at(-1)
  return {
    start, end, over: today > end, days: days.length,
    logged: s.filter((x) => x.any).length, food: fed.length,
    kcal: mean(fed.map((x) => x.macros.kcal)), protein: mean(fed.map((x) => x.macros.p)),
    proteinDays: fed.filter((x) => x.macros.p >= targets.p).length, waterDays: s.filter((x) => x.water >= targets.water).length,
    water: mean(s.filter((x) => x.water > 0).map((x) => x.water)),
    workouts: sum((x) => x.workouts), minutes: sum((x) => x.minutes), tasks: sum((x) => x.tasksDone), focus: sum((x) => x.focus),
    mood: felt('mood'), energy: felt('energy'),
    weight: last && before && { from: before.value, to: last.value },
    habits: habits.map((h) => ({ id: h.id, name: h.name, done: days.filter((d) => ticks(entries, h.id).has(d)).length, goal: perWeek(h) })),
    best: days.map((d, i) => ({ d, n: +(s[i].macros.p >= targets.p) + +(s[i].water >= targets.water) + +(s[i].workouts > 0) + Math.min(3, s[i].tasksDone) / 3 })).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n)[0]?.d,
  }
}

/** What went well and what to try, straight from the numbers. Says nothing where there is too little to go on. */
export function remarks(w: Week, prev: Week, targets: Targets) {
  const good: string[] = [], next: string[] = []
  if (w.workouts >= targets.sessions) good.push(`You trained ${some(w.workouts, 'time')}, your goal was ${targets.sessions}.`)
  else if (w.over && prev.workouts + w.workouts > 0) next.push(`${some(targets.sessions - w.workouts, 'workout')} short of your goal of ${targets.sessions}. Give the next ones a set time in the Agenda.`)
  if (w.food >= 3) {
    if (w.proteinDays >= Math.ceil(w.food * 0.7)) good.push(`Protein goal reached on ${w.proteinDays} of ${w.food} days with food logged.`)
    else next.push(`Protein came to ${n0(w.protein!)} g a day on average, ${n0(Math.max(1, targets.p - w.protein!))} g under your goal.`)
  }
  if (w.water !== undefined && w.waterDays >= 5) good.push(`Enough water on ${w.waterDays} days.`)
  else if (w.over && w.water !== undefined) next.push(`Water goal reached on ${some(w.waterDays, 'day')}. A glass with every meal is an easy start.`)
  const kept = w.habits.filter((h) => h.done >= h.goal)
  if (kept.length) good.push(`${kept.map((h) => h.name).join(', ')}: kept all week.`)
  const weak = w.over ? w.habits.filter((h) => h.done < h.goal / 2).sort((a, b) => a.done / a.goal - b.done / b.goal)[0] : undefined
  if (weak) next.push(`${weak.name}: ${weak.done} of ${weak.goal}. If it keeps slipping, make it smaller or pick fewer days.`)
  if (w.focus >= 60) good.push(`${minutesLabel(w.focus)} of focused work.`)
  if (w.tasks > prev.tasks && w.tasks >= 3) good.push(`${w.tasks} tasks finished, ${w.tasks - prev.tasks} more than the week before.`)
  if (w.over && w.logged < 4 && w.logged > 0) next.push(`Only ${some(w.logged, 'day')} logged, so these numbers say little. One line a day is enough.`)
  return { good: good.slice(0, 4), next: next.slice(0, 3) }
}

export const reviewId = (start: Day) => `review-${start}`
/** The week to look back on: the last full one until Sunday, when this one is nearly done. */
export const reviewWeek = (today: Day) => (weekday(today) === 6 ? startOfWeek(today) : addDays(startOfWeek(today), -7))

/* ---------- patterns ---------- */

export type Pattern = { text: string; with: number; without: number; days: [number, number] }
const ENOUGH = 5
/** Days with something against days without, for mood and energy. Needs enough of both and a clear difference. */
export function patterns(entries: Entry[], targets: Targets, habits: Habit[], today: Day): Pattern[] {
  const from = addDays(today, -89)
  const out: Pattern[] = []
  for (const m of ['mood', 'energy'] as const) {
    const list = series(entries, m).filter((e) => e.day >= from && e.day <= today)
    if (list.length < ENOUGH * 2) continue
    const splits: [string, (d: Day) => boolean | undefined][] = [
      ['days you train', (d) => statsFor(entries, d).workouts > 0],
      ['days you reach your protein goal', (d) => (statsFor(entries, d).macros.kcal ? statsFor(entries, d).macros.p >= targets.p : undefined)],
      ['days you drink enough', (d) => (statsFor(entries, d).water ? statsFor(entries, d).water >= targets.water : undefined)],
      ...habits.map((h): [string, (d: Day) => boolean] => [`days with “${h.name}”`, (d) => ticks(entries, h.id).has(d)]),
      ['weekends', (d) => weekday(d) > 4],
    ]
    for (const [label, test] of splits) {
      const yes: number[] = [], no: number[] = []
      for (const e of list) { const t = test(e.day); if (t !== undefined) (t ? yes : no).push(e.value) }
      if (yes.length < ENOUGH || no.length < ENOUGH) continue
      const a = mean(yes)!, b = mean(no)!
      if (Math.abs(a - b) < 0.5) continue
      const on = label === 'weekends' ? 'at weekends' : `on ${label}`
      out.push({ text: `${m === 'mood' ? 'Mood' : 'Energy'} is ${a > b ? 'higher' : 'lower'} ${on}`, with: a, without: b, days: [yes.length, no.length] })
    }
  }
  return out.sort((a, b) => Math.abs(b.with - b.without) - Math.abs(a.with - a.without)).slice(0, 4)
}
