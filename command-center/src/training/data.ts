import { isDay } from '../lib/time'
import { BUILT_IN } from './library'
import type { Find } from './workouts'
import {
  DEFAULT_PROFILE, EQUIPMENT, FOCUS, GOALS, MUSCLES, TIERS,
  type Exercise, type Item, type Muscle, type PlanDay, type Prefs, type Profile, type Routine, type Session, type SetLog, type Workout,
} from './types'

/** `exercises` holds only the user's own; the library ships with the app. */
export type Training = {
  profile: Profile; exercises: Exercise[]; workouts: Workout[]; routines: Routine[]; sessions: Session[]; sets: SetLog[]
}
export const EMPTY_TRAINING: Training = { profile: DEFAULT_PROFILE, exercises: [], workouts: [], routines: [], sessions: [], sets: [] }

let cache: { own: Exercise[]; find: Find } | null = null
/** Looks up an exercise, built in or the user's own. */
export function finder(own: Exercise[]): Find {
  if (cache?.own !== own) {
    const map = new Map(own.map((e) => [e.id, e]))
    cache = { own, find: (id) => BUILT_IN.get(id) ?? map.get(id) }
  }
  return cache!.find
}

/** One record per muscle an exercise trains. */
type Link = { id: string; exercise: string; muscle: Muscle; role: 'primary' | 'secondary' }
export const linksOf = (e: Exercise): Link[] => (['primary', 'secondary'] as const).flatMap((role) =>
  e[role].map((muscle) => ({ id: `${e.id}:${muscle}`, exercise: e.id, muscle, role })))
export const bare = ({ primary: _p, secondary: _s, ...rest }: Exercise) => rest

export const packTraining = (t: Training) => ({
  profile: t.profile, exercises: t.exercises.map(bare), exerciseMuscles: t.exercises.flatMap(linksOf),
  workouts: t.workouts, routines: t.routines, sessions: t.sessions, sets: t.sets,
})

/* ---------- checks for stored and imported records ---------- */

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isId = (v: unknown): v is string => isStr(v) && !!v && v.length < 80
const num = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const opt = (v: unknown, f: (v: unknown) => boolean) => v === undefined || f(v)
const stamp = (v: unknown) => num(v, 0, 8.64e15)
const listOf = (v: unknown, f: (v: unknown) => boolean): v is unknown[] => Array.isArray(v) && v.every(f)
const among = (o: object | readonly string[]) => (v: unknown) => isStr(v) && (Array.isArray(o) ? o.includes(v) : Object.hasOwn(o, v))
const STRAINS = ['wrists', 'shoulders', 'knees', 'back', 'ankles']

export const isItem = (v: unknown): v is Item => isObj(v) && isId(v.ex) &&
  num(v.sets, 1, 20) && num(v.target, 1, 3600) && num(v.rest, 0, 900) && opt(v.weight, (w) => num(w, 0, 1000))
const isExercise = (v: unknown) => isObj(v) && isId(v.id) && !BUILT_IN.has(v.id) && isStr(v.name) && !!v.name && num(v.level, 1, 10) &&
  (v.unit === 'reps' || v.unit === 'seconds') && ['strength', 'cardio', 'mobility'].includes(v.kind as string) &&
  listOf(v.equipment, among(EQUIPMENT)) && isStr(v.how) && isStr(v.mistakes) && opt(v.easier, isId) && opt(v.harder, isId) && listOf(v.strain, among(STRAINS))
const isWorkout = (v: unknown): v is Workout => isObj(v) && isId(v.id) && isStr(v.name) && among(FOCUS)(v.focus) && among(TIERS)(v.tier) && listOf(v.items, isItem) && opt(v.note, isStr)
export const isPrefs = (v: unknown): v is Prefs => isObj(v) && among(GOALS)(v.goal) && among(TIERS)(v.tier) && listOf(v.equipment, among(EQUIPMENT)) &&
  listOf(v.muscles, among(MUSCLES)) && num(v.days, 1, 7) && num(v.minutes, 5, 120) && listOf(v.avoid, isId) && listOf(v.strain, among(STRAINS))
export const isPlanDay = (v: unknown): v is PlanDay => isObj(v) && num(v.weekday, 0, 6) && Number.isInteger(v.weekday) && isStr(v.title) && isStr(v.reason) && listOf(v.items, isItem) && v.items.length > 0
const isRoutine = (v: unknown): v is Routine => isObj(v) && isId(v.id) && stamp(v.created) && typeof v.active === 'boolean' && isPrefs(v.prefs) && listOf(v.days, isPlanDay)
const isSession = (v: unknown): v is Session => isObj(v) && isId(v.id) && isDay(v.day) && isStr(v.title) && stamp(v.started) && opt(v.finished, stamp) &&
  listOf(v.items, isItem) && num(v.at, 0, 1000) && num(v.ms, 0, 1e9) && stamp(v.seen) && opt(v.restUntil, stamp)
const isSet = (v: unknown): v is SetLog => isObj(v) && isId(v.id) && isId(v.session) && isId(v.exercise) && num(v.item, 0, 1000) && stamp(v.at) &&
  opt(v.reps, (n) => num(n, 0, 10000)) && opt(v.seconds, (n) => num(n, 0, 86400)) && opt(v.weight, (n) => num(n, 0, 1000)) &&
  opt(v.effort, (e) => ['easy', 'good', 'hard'].includes(e as string))

function readProfile(v: unknown): Profile {
  const p = { ...DEFAULT_PROFILE }
  if (!isObj(v)) return p
  if (v.place === 'Home' || v.place === 'Gym') p.place = v.place
  if (listOf(v.equipment, among(EQUIPMENT))) p.equipment = v.equipment as Profile['equipment']
  if (among(TIERS)(v.tier)) p.tier = v.tier as Profile['tier']
  if (among(GOALS)(v.goal)) p.goal = v.goal as Profile['goal']
  if (num(v.minutes, 5, 120)) p.minutes = v.minutes
  if (listOf(v.favourites, isId)) p.favourites = v.favourites as string[]
  return p
}

/** Reads the stores or a backup. Records that don't check out are left out and counted. */
export function readTraining(raw: Obj): { data: Training; skipped: number } {
  let skipped = 0
  const rows = <T>(v: unknown, f: (x: unknown) => boolean): T[] => {
    if (!Array.isArray(v)) return []
    const good = v.filter(f)
    skipped += v.length - good.length
    return good as T[]
  }
  const links = new Map<string, { primary: Muscle[]; secondary: Muscle[] }>()
  for (const l of rows<Link>(raw.exerciseMuscles, (x) => isObj(x) && isId(x.exercise) && among(MUSCLES)(x.muscle) && (x.role === 'primary' || x.role === 'secondary'))) {
    const at = links.get(l.exercise) ?? { primary: [], secondary: [] }
    at[l.role].push(l.muscle)
    links.set(l.exercise, at)
  }
  const exercises = rows<Exercise>(raw.exercises, (x) => isExercise(x) && !!links.get((x as Obj).id as string)?.primary.length)
    .map((e) => ({ ...e, ...links.get(e.id)! }))
  const sessions = rows<Session>(raw.sessions, isSession)
  const ids = new Set(sessions.map((s) => s.id))
  return {
    data: {
      profile: readProfile(raw.profile), exercises, sessions,
      workouts: rows(raw.workouts, isWorkout), routines: rows(raw.routines, isRoutine),
      sets: rows(raw.sets, (x) => isSet(x) && ids.has((x as SetLog).session)),
    },
    skipped,
  }
}
