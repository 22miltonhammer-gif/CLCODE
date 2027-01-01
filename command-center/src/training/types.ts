import type { Day } from '../lib/time'

export const MUSCLES = {
  chest: 'Chest', delts: 'Front and side shoulders', rear: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', upper: 'Upper back', lats: 'Lats', lower: 'Lower back', abs: 'Abs', obliques: 'Obliques',
  glutes: 'Glutes', quads: 'Quads', hams: 'Hamstrings', calves: 'Calves',
} as const
export type Muscle = keyof typeof MUSCLES
export const MUSCLE_IDS = Object.keys(MUSCLES) as Muscle[]

export const EQUIPMENT = {
  kettlebell: 'Kettlebell', dumbbells: 'Dumbbells', barbell: 'Barbell', bench: 'Bench', bar: 'Pull-up bar', cable: 'Cables', machine: 'Machines',
} as const
export type Equipment = keyof typeof EQUIPMENT
export const EQUIPMENT_IDS = Object.keys(EQUIPMENT) as Equipment[]
const LOADED: Equipment[] = ['kettlebell', 'dumbbells', 'barbell', 'cable', 'machine']

/** Joints an exercise leans on, so it can be left out when one of them is a problem. */
export type Strain = 'wrists' | 'shoulders' | 'knees' | 'back' | 'ankles'
export type Exercise = {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[]; equipment: Equipment[]
  /** 1 to 10. 0 means it isn't rated, as for a body part logged without an exercise. */
  level: number
  unit: 'reps' | 'seconds'; kind: 'strength' | 'cardio' | 'mobility'
  how: string; mistakes: string; easier?: string; harder?: string
  /** Reps or seconds are for each side. */
  sided?: boolean
  jump?: boolean; strain: Strain[]
  /** One-rep max as a share of body weight that scores 100. Per hand for dumbbells. */
  standard?: number
  custom?: boolean; hidden?: boolean
}
export const isLoaded = (e: Exercise) => e.equipment.some((q) => LOADED.includes(q))

export const TIERS = ['Beginner', 'Intermediate', 'Advanced'] as const
export type Tier = (typeof TIERS)[number]
export const FOCUS = ['Full body', 'Legs', 'Upper body', 'Arms', 'Core', 'Cardio', 'Mobility'] as const
export type Focus = (typeof FOCUS)[number]
export const GOALS = ['Muscle', 'Strength', 'Fitness', 'General'] as const
export type Goal = (typeof GOALS)[number]

export type Item = { ex: string; sets: number; target: number; rest: number; weight?: number }
export type Workout = { id: string; name: string; focus: Focus; tier: Tier; items: Item[]; note?: string; custom?: boolean }

export type Session = {
  id: string; day: Day; title: string; started: number; finished?: number
  items: Item[]
  /** The exercise the player is on. */
  at: number
  restUntil?: number
  /** Active time so far, and when it was last counted. Long gaps don't count. */
  ms: number; seen: number
  paused?: boolean; quick?: boolean
}
export type Effort = 'easy' | 'good' | 'hard'
export type SetLog = {
  id: string; session: string; exercise: string
  /** Place in the session's list of exercises. */
  item: number
  at: number; reps?: number; seconds?: number; weight?: number; effort?: Effort
}
export type PlanDay = { weekday: number; title: string; reason: string; items: Item[] }
export type Prefs = {
  goal: Goal; tier: Tier; equipment: Equipment[]; muscles: Muscle[]; days: number; minutes: number
  avoid: string[]; strain: Strain[]
}
export type Routine = { id: string; created: number; active: boolean; prefs: Prefs; days: PlanDay[] }
export type Profile = {
  place: 'Home' | 'Gym'
  /** What there is at home. The gym has everything. */
  equipment: Equipment[]
  tier: Tier; minutes: number; goal: Goal; favourites: string[]
}
export const DEFAULT_PROFILE: Profile = { place: 'Home', equipment: [], tier: 'Beginner', minutes: 20, goal: 'General', favourites: [] }
export const available = (p: Profile): Equipment[] => (p.place === 'Gym' ? EQUIPMENT_IDS : p.equipment)
export const fits = (e: Exercise, have: readonly Equipment[]) => e.equipment.every((q) => have.includes(q))
