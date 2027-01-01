import type { Day } from './time'

export type Kind = 'food' | 'workout' | 'event' | 'task' | 'metric' | 'note' | 'habit'
export type MetricName = 'weight' | 'hrv' | 'rhr' | 'sleep' | 'steps' | 'bodyfat' | 'water' | 'mood' | 'energy' | 'focus'
export type Macros = { kcal: number; p: number; c: number; f: number }
/** `known: false` means nothing in the food table matched, so it counts as zero. */
/** `water` is ml, for water logged as part of a meal. `via` is the USDA food it was matched to. */
export type FoodItem = Macros & { name: string; qty: string; known: boolean; water?: number; via?: string }

/** Repeats every so many days, weeks, months or years, counted from a date. Weekly ones name their days, 0 = Monday. */
export type Repeat = { every: number; unit: 'day' | 'week' | 'month' | 'year'; from: Day; days?: number[]; until?: Day }
/** `skip` are the dates taken out by hand. */
type Repeats = { repeat?: Repeat; skip?: Day[] }

type Base = {
  id: string
  /** What was typed. */
  text: string
  /** When it was logged. */
  created: number
  /** Day it belongs to: eaten, trained, scheduled or due. */
  day: Day
  /** HH:MM. Missing means all day. */
  time?: string
}
export type Food = Base & { kind: 'food'; items: FoodItem[] }
export type Workout = Base & {
  kind: 'workout'; activity: string; minutes?: number; km?: number
  sets?: number; reps?: number; load?: number
  /** kg lifted in all, for sessions from Training, where sets differ. */
  volume?: number
}
export type Event = Base & Repeats & { kind: 'event'; title: string; end?: string; deadline?: boolean }
export type Task = Base & Repeats & {
  kind: 'task'; title: string; pri: 1 | 2 | 3; hasDue: boolean; doneAt?: number
  /** On a finished date of a repeating task: the task it came from. */
  of?: string
  /** Smaller parts, ticked off inside the task. */
  steps?: Step[]
}
export type Metric = Base & { kind: 'metric'; metric: MetricName; value: number }
export type Note = Base & { kind: 'note'; title: string }
export type Step = { title: string; done?: boolean }
/** One day a habit was done. */
export type Tick = Base & { kind: 'habit'; habit: string; title: string }
export type Entry = Food | Workout | Event | Task | Metric | Note | Tick

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
export type Draft = DistributiveOmit<Entry, 'id' | 'created'>

/** Daily macros and water in ml; training sessions are per week. */
export type Targets = Macros & { water: number; sessions: number }
export const DEFAULT_TARGETS: Targets = { kcal: 2600, p: 120, c: 360, f: 75, water: 2500, sessions: 4 }

export const METRICS: Record<MetricName, { label: string; unit: string; digits: number }> = {
  weight: { label: 'Weight', unit: 'kg', digits: 1 },
  hrv: { label: 'HRV', unit: 'ms', digits: 0 },
  rhr: { label: 'Resting HR', unit: 'bpm', digits: 0 },
  // No longer offered; kept so entries logged before still open.
  sleep: { label: 'Sleep', unit: 'h', digits: 1 },
  steps: { label: 'Steps', unit: '', digits: 0 },
  water: { label: 'Water', unit: 'ml', digits: 0 },
  bodyfat: { label: 'Body fat', unit: '%', digits: 1 },
  mood: { label: 'Mood', unit: 'of 5', digits: 0 },
  energy: { label: 'Energy', unit: 'of 5', digits: 0 },
  focus: { label: 'Focus', unit: 'min', digits: 0 },
}
