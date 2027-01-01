import { getState, set, uid, write } from '../lib/store'
import { dayOf } from '../lib/time'
import { bare, linksOf, type Training } from './data'
import type { Exercise, Item, Profile, Routine, Session, SetLog, Workout } from './types'

export { uid }
const training = () => getState().training
const patch = (next: Partial<Training>) => set({ training: { ...training(), ...next } })
const upsert = <T extends { id: string }>(list: T[], x: T) => {
  const i = list.findIndex((y) => y.id === x.id)
  return i < 0 ? [...list, x] : list.with(i, x)
}

export function setProfile(p: Partial<Profile>) {
  const profile = { ...training().profile, ...p }
  patch({ profile })
  void write((s) => s.trainingProfile.put(profile, 'me'), ['trainingProfile'])
}
export function toggleFavourite(id: string) {
  const { favourites } = training().profile
  setProfile({ favourites: favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id] })
}

export function saveExercise(e: Exercise) {
  const old = training().exercises.find((x) => x.id === e.id)
  patch({ exercises: upsert(training().exercises, e) })
  void write((s) => {
    if (old) for (const l of linksOf(old)) s.exerciseMuscles.delete(l.id)
    s.exercises.put(bare(e))
    for (const l of linksOf(e)) s.exerciseMuscles.put(l)
  }, ['exercises', 'exerciseMuscles'])
}
export function saveWorkout(w: Workout) {
  patch({ workouts: upsert(training().workouts, w) })
  void write((s) => s.workouts.put(w), ['workouts'])
}
export function removeWorkout(id: string) {
  patch({ workouts: training().workouts.filter((w) => w.id !== id) })
  void write((s) => s.workouts.delete(id), ['workouts'])
}
/** Saves a plan as the running one. Earlier plans are kept, switched off. */
export function saveRoutine(r: Routine) {
  const routines = upsert(training().routines, r).map((x) => (x.id !== r.id && x.active && r.active ? { ...x, active: false } : x))
  patch({ routines })
  void write((s) => routines.forEach((x) => s.routines.put(x)), ['routines'])
}

/* ---------- sessions ---------- */

export const activeSession = (t: Training) => t.sessions.find((s) => !s.finished)

export function startSession(title: string, items: Item[]): Session {
  const now = Date.now()
  const s: Session = { id: uid(), day: dayOf(now), title, started: now, items, at: 0, ms: 0, seen: now }
  putSession(s)
  return s
}
/** Saves a session. Given `sets`, they replace all it had. */
export function putSession(x: Session, sets?: SetLog[]) {
  const keep = new Set(sets?.map((y) => y.id))
  const gone = sets ? training().sets.filter((y) => y.session === x.id && !keep.has(y.id)) : []
  patch({ sessions: upsert(training().sessions, x), ...(sets && { sets: [...training().sets.filter((y) => y.session !== x.id), ...sets] }) })
  void write((s) => {
    s.sessions.put(x)
    gone.forEach((y) => s.sets.delete(y.id))
    sets?.forEach((y) => s.sets.put(y))
  }, ['sessions', 'sets'])
}
/** One set and the state of its session, in one write, so neither can be lost alone. */
export function logSet(x: Session, entry: SetLog) {
  patch({ sessions: upsert(training().sessions, x), sets: upsert(training().sets, entry) })
  void write((s) => { s.sessions.put(x); s.sets.put(entry) }, ['sessions', 'sets'])
}
export function removeSet(id: string) {
  patch({ sets: training().sets.filter((x) => x.id !== id) })
  void write((s) => s.sets.delete(id), ['sets'])
}
export function removeSession(id: string) {
  const sets = training().sets.filter((x) => x.session === id)
  patch({ sessions: training().sessions.filter((x) => x.id !== id), sets: training().sets.filter((x) => x.session !== id) })
  void write((s) => { s.sessions.delete(id); sets.forEach((x) => s.sets.delete(x.id)) }, ['sessions', 'sets'])
}
