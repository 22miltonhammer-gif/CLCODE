import { BUILT_IN } from './library'
import { isLoaded, type Exercise, type Focus, type Goal, type Item, type Tier, type Workout } from './types'

export type Find = (id: string) => Exercise | undefined

/** Reps or seconds to aim for, before any history. */
export function targetFor(e: Exercise, tier: Tier, goal: Goal = 'General') {
  const n = tier === 'Beginner' ? 0 : tier === 'Intermediate' ? 1 : 2
  if (e.kind === 'mobility') return e.sided ? 30 : 40
  if (e.unit === 'seconds') return [20, 30, 40][n]
  if (isLoaded(e)) return goal === 'Strength' ? 5 : goal === 'Fitness' ? 15 : 10
  // Fewer reps of the harder moves.
  const base = [8, 12, 15][n] + (goal === 'Fitness' ? 3 : goal === 'Strength' ? -2 : 0)
  return Math.max(4, base - (e.level > 6 ? 4 : 0))
}

const SETUP = 10
/** Seconds for one set with its rest. */
const cost = (e: Exercise, i: Item) => i.target * (e.unit === 'seconds' ? 1 : 3) * (e.sided ? 2 : 1) + SETUP + i.rest
export function seconds(items: Item[], find: Find) {
  let s = 0
  for (const i of items) { const e = find(i.ex); if (e) s += cost(e, i) * i.sets }
  return Math.max(0, s - (items.at(-1)?.rest ?? 0))
}
export const minutesOf = (items: Item[], find: Find) => Math.max(1, Math.round(seconds(items, find) / 60))

/** Adds sets in turn until the time is used up. Exercises that don't fit are left off the end. */
export function fill(list: Exercise[], minutes: number, tier: Tier, rest: number, goal?: Goal, most = 5): Item[] {
  const limit = minutes * 60
  const find: Find = (id) => list.find((e) => e.id === id)
  const items: Item[] = []
  for (const e of list) {
    const next = { ex: e.id, sets: 1, target: targetFor(e, tier, goal), rest }
    if (items.length && seconds([...items, next], find) > limit) break
    items.push(next)
  }
  for (let round = 2; round <= most; round++) {
    for (const i of items) {
      i.sets++
      if (seconds(items, find) > limit * 1.04) { i.sets--; return items }
    }
  }
  return items
}

type Row = [id: string, name: string, focus: Focus, tier: 0 | 1 | 2, minutes: number, rest: number, exercises: string, note?: string]
const NAMES: Tier[] = ['Beginner', 'Intermediate', 'Advanced']
const ROWS: Row[] = [
  ['low-5', 'Low motivation', 'Full body', 0, 5, 15, 'march chair-squat wall-pushup glute-bridge bird-dog child-pose', 'Five easy minutes. Showing up is the whole goal.'],
  ['full-10', 'Quick full body', 'Full body', 0, 10, 25, 'squat incline-pushup glute-bridge snow-angel knee-plank'],
  ['quiet-20', 'Quiet full body', 'Full body', 0, 20, 30, 'squat knee-pushup reverse-lunge prone-ytw glute-bridge dead-bug side-plank', 'No jumping, so it works in a flat.'],
  ['full-20', 'Full body basics', 'Full body', 0, 20, 40, 'squat knee-pushup prone-pulldown raised-bridge down-dog-press plank'],
  ['full-30', 'Full body builder', 'Full body', 1, 30, 45, 'split-squat pushup prone-ytw single-bridge pike-pushup towel-curl leg-raise'],
  ['full-45', 'Full body challenge', 'Full body', 2, 45, 50, 'bulgarian decline-pushup floor-slide leg-slide high-pike-pushup diamond-pushup single-calf hollow-hold burpee'],
  ['legs-10', 'Easy legs', 'Legs', 0, 10, 25, 'squat glute-bridge step-up calf-raise'],
  ['legs-20', 'Leg day', 'Legs', 1, 20, 40, 'split-squat raised-bridge tempo-squat single-calf wall-sit'],
  ['legs-30', 'Single-leg strength', 'Legs', 2, 30, 50, 'shrimp-squat leg-slide bulgarian single-hinge single-calf'],
  ['upper-10', 'First pushups', 'Upper body', 0, 10, 30, 'incline-pushup snow-angel knee-pushup prone-pulldown'],
  ['upper-20', 'Push and pull', 'Upper body', 1, 20, 40, 'pushup prone-ytw pike-pushup prone-pulldown chair-dip towel-curl'],
  ['upper-30', 'Hard upper body', 'Upper body', 2, 30, 50, 'archer-pushup floor-slide high-pike-pushup prone-ytw diamond-pushup towel-curl'],
  ['back-10', 'Posture reset', 'Upper body', 0, 10, 20, 'wall-slide snow-angel prone-ytw superman bird-dog', 'For after a day at a desk.'],
  ['arms-10', 'Arms, no weights', 'Arms', 0, 10, 25, 'close-knee-pushup towel-curl chair-dip towel-wring'],
  ['arms-20', 'Arm builder', 'Arms', 1, 20, 35, 'diamond-pushup towel-curl chair-dip towel-hold close-knee-pushup towel-wring'],
  ['core-5', 'Core in five', 'Core', 0, 5, 15, 'dead-bug knee-plank heel-tap crunch'],
  ['core-10', 'Core ten', 'Core', 1, 10, 20, 'plank bicycle side-plank bent-leg-raise flutter-kick'],
  ['core-20', 'Strong core', 'Core', 2, 20, 30, 'hollow-hold side-plank-dip leg-raise long-plank v-up russian-twist'],
  ['cardio-5', 'Wake-up cardio', 'Cardio', 0, 5, 10, 'march step-jack shadow-box skater-step'],
  ['cardio-10', 'Low-impact cardio', 'Cardio', 0, 10, 15, 'step-jack shadow-box skater-step inchworm march', 'No jumping.'],
  ['cardio-20', 'Sweat twenty', 'Cardio', 1, 20, 20, 'jumping-jack mountain-climber skater-jump step-burpee high-knees bear-crawl'],
  ['cardio-30', 'Engine builder', 'Cardio', 2, 30, 25, 'burpee high-knees skater-jump mountain-climber squat-jump bear-crawl shadow-box'],
  ['mob-5', 'Five-minute stretch', 'Mobility', 0, 5, 5, 'cat-cow hip-flexor child-pose chest-opener'],
  ['mob-10', 'Daily mobility', 'Mobility', 0, 10, 5, 'cat-cow thread-needle hip-flexor hip-90 ankle-rock down-dog child-pose'],
  ['mob-20', 'Deep mobility', 'Mobility', 1, 20, 5, 'cat-cow greatest-stretch hip-90 thread-needle deep-squat ham-stretch hip-flexor ankle-rock chest-opener child-pose'],
  // One kettlebell
  ['kb-10', 'Kettlebell ten', 'Full body', 1, 10, 30, 'kb-goblet kb-row kb-press kb-deadlift'],
  ['kb-20', 'Kettlebell full body', 'Full body', 0, 20, 45, 'kb-goblet kb-floor-press kb-deadlift kb-row kb-curl'],
  ['kb-30', 'Kettlebell strength', 'Full body', 1, 30, 60, 'kb-swing kb-goblet kb-press kb-row kb-rdl kb-floor-press'],
  // Gym
  ['gym-first-30', 'First gym day', 'Full body', 0, 30, 60, 'leg-press machine-press pulldown leg-curl machine-shoulder knee-plank', 'Machines only. Start light and learn the moves.'],
  ['gym-full-45', 'Gym full body', 'Full body', 1, 45, 75, 'bb-squat db-bench cable-row bb-rdl db-press pulldown plank'],
  ['gym-strength-45', 'Big lifts', 'Full body', 2, 45, 120, 'bb-squat bb-bench bb-row bb-press', 'Warm up with lighter sets first.'],
  ['gym-push-45', 'Push day', 'Upper body', 1, 45, 75, 'bb-bench db-press db-incline db-lateral cable-fly pushdown'],
  ['gym-pull-45', 'Pull day', 'Upper body', 1, 45, 75, 'pulldown bb-row face-pull db-row db-curl db-hammer'],
  ['gym-legs-45', 'Gym leg day', 'Legs', 1, 45, 90, 'bb-squat bb-rdl leg-press leg-curl machine-calf'],
  ['gym-legs-20', 'Machine legs', 'Legs', 0, 20, 60, 'leg-press leg-curl leg-ext machine-calf'],
  ['gym-upper-30', 'Gym upper body', 'Upper body', 1, 30, 60, 'db-bench pulldown db-press cable-row pushdown cable-curl'],
  ['gym-db-30', 'Dumbbells only', 'Full body', 1, 30, 60, 'db-lunge db-press db-rdl db-curl db-lateral db-tri-ext'],
  ['gym-arms-20', 'Gym arms', 'Arms', 1, 20, 45, 'bb-curl pushdown db-hammer db-tri-ext'],
  ['gym-core-10', 'Gym core', 'Core', 1, 10, 30, 'hang-knee pallof back-ext'],
  ['gym-cardio-20', 'Gym cardio', 'Cardio', 0, 20, 30, 'bike rower march'],
]

export const READY: (Workout & { minutes: number })[] = ROWS.map(([id, name, focus, tier, minutes, rest, list, note]) => {
  const exercises = list.split(' ').map((x) => {
    const e = BUILT_IN.get(x)
    if (!e) throw new Error(`${id}: no exercise ${x}`)
    return e
  })
  // Cardio at the gym is done in longer stretches.
  const items = id === 'gym-cardio-20'
    ? [{ ex: 'bike', sets: 1, target: 480, rest: 60 }, { ex: 'rower', sets: 2, target: 180, rest: 60 }, { ex: 'march', sets: 1, target: 120, rest: 30 }]
    : fill(exercises, minutes, NAMES[tier], rest, id === 'gym-strength-45' ? 'Strength' : 'General')
  return { id, name, focus, tier: NAMES[tier], minutes, items, note }
})
