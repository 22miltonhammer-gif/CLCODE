import { MUSCLE_IDS, type Muscle } from '../training/types'

/** Widgets with a layout of their own. Everything else is a `stat`: one number, drawn the way you like. */
export const BLOCKS = {
  summary: 'Summary', goals: 'Daily goals', tasks: 'Priority queue', log: 'Today’s log', upcoming: 'Coming up', water: 'Water glass',
  habits: 'Habits', macros: 'Macros', workout: 'Today’s workout', muscles: 'Top muscles', body: 'Body map',
  mood: 'How you feel', focus: 'Focus timer', review: 'This week',
} as const
export type BlockId = keyof typeof BLOCKS

export const PERIODS = ['day', 'week', 'month', 'all'] as const
export type Period = (typeof PERIODS)[number]
/**
 * daily: an amount per day, averaged over longer periods. total: added up over the period.
 * latest: the newest reading. pick: a name worked out from training.
 */
type Def = { label: string; group: 'Food' | 'Training' | 'Body' | 'Habits'; sort: 'daily' | 'total' | 'latest' | 'pick'; unit: string; goal?: number; step?: number }
export const STATS = {
  kcal: { label: 'Calories', group: 'Food', sort: 'daily', unit: 'kcal', step: 50 },
  kcalLeft: { label: 'Calories left', group: 'Food', sort: 'pick', unit: 'kcal' },
  protein: { label: 'Protein', group: 'Food', sort: 'daily', unit: 'g', step: 5 },
  carbs: { label: 'Carbs', group: 'Food', sort: 'daily', unit: 'g', step: 5 },
  fat: { label: 'Fat', group: 'Food', sort: 'daily', unit: 'g', step: 5 },
  water: { label: 'Water', group: 'Food', sort: 'daily', unit: 'l', step: 0.25 },
  workouts: { label: 'Workouts', group: 'Training', sort: 'total', unit: 'workouts', goal: 4, step: 1 },
  minutes: { label: 'Training time', group: 'Training', sort: 'total', unit: 'min', goal: 150, step: 10 },
  sets: { label: 'Sets', group: 'Training', sort: 'total', unit: 'sets', goal: 40, step: 5 },
  volume: { label: 'Weight lifted', group: 'Training', sort: 'total', unit: 'kg', goal: 2000, step: 100 },
  mostTrained: { label: 'Most trained', group: 'Training', sort: 'pick', unit: '' },
  leastTrained: { label: 'Least trained', group: 'Training', sort: 'pick', unit: '' },
  strongest: { label: 'Strongest', group: 'Training', sort: 'pick', unit: '' },
  muscleSets: { label: 'Muscle sets', group: 'Training', sort: 'total', unit: 'sets', goal: 10, step: 1 },
  muscleScore: { label: 'Muscle strength', group: 'Training', sort: 'latest', unit: 'of 100', goal: 100, step: 5 },
  exercise: { label: 'Exercise best', group: 'Training', sort: 'latest', unit: '' },
  record: { label: 'Newest record', group: 'Training', sort: 'pick', unit: '' },
  weekStreak: { label: 'Workout streak', group: 'Training', sort: 'pick', unit: 'weeks' },
  weight: { label: 'Body weight', group: 'Body', sort: 'latest', unit: 'kg' },
  weightGoal: { label: 'Weight goal', group: 'Body', sort: 'pick', unit: 'kg' },
  bodyfat: { label: 'Body fat', group: 'Body', sort: 'latest', unit: '%' },
  steps: { label: 'Steps', group: 'Body', sort: 'latest', unit: 'steps', goal: 10000, step: 500 },
  rhr: { label: 'Resting pulse', group: 'Body', sort: 'latest', unit: 'bpm' },
  hrv: { label: 'HRV', group: 'Body', sort: 'latest', unit: 'ms' },
  mood: { label: 'Mood', group: 'Body', sort: 'latest', unit: 'of 5' },
  energy: { label: 'Energy', group: 'Body', sort: 'latest', unit: 'of 5' },
  dayStreak: { label: 'Day streak', group: 'Habits', sort: 'pick', unit: 'days' },
  habitStreak: { label: 'Habit streak', group: 'Habits', sort: 'pick', unit: '' },
  habitDays: { label: 'Habit days', group: 'Habits', sort: 'total', unit: 'days', goal: 7, step: 1 },
  tasks: { label: 'Tasks done', group: 'Habits', sort: 'total', unit: 'tasks', goal: 15, step: 1 },
  focus: { label: 'Focus time', group: 'Habits', sort: 'total', unit: 'min', goal: 300, step: 15 },
} as const satisfies Record<string, Def>
export type StatId = keyof typeof STATS
export const def = (s: StatId): Def => STATS[s]

export const LOOKS = { number: 'Number', ring: 'Ring', bar: 'Bar', chart: 'Chart' } as const
export type Look = keyof typeof LOOKS
export const TONES = { dark: 'Dark', orange: 'Orange', light: 'White' } as const
export type Tone = keyof typeof TONES
export type Size = 'small' | 'wide'

export type Widget = {
  id: string; type: BlockId | 'stat'; size: Size
  stat?: StatId; look?: Look; period?: Period; tone?: Tone; title?: string; goal?: number; muscle?: Muscle; exercise?: string
  /** Id of a habit. Without one, or once it's deleted, the first is shown. */
  habit?: string
}

export const looksOf = (s: StatId): Look[] => {
  const d = def(s)
  return s === 'weightGoal' ? ['number', 'ring', 'bar'] : d.sort === 'pick' ? ['number'] : d.step ? ['number', 'ring', 'bar', 'chart'] : ['number', 'chart']
}
export const periodsOf = (s: StatId): Period[] =>
  s === 'mostTrained' || s === 'leastTrained' ? ['week', 'month', 'all'] : ['daily', 'total'].includes(def(s).sort) ? ['day', 'week', 'month'] : []
export const periodLabel = (s: StatId, p: Period) =>
  p === 'day' ? 'Today' : p === 'all' ? 'All time' : def(s).sort === 'daily' ? (p === 'week' ? '7-day average' : '30-day average')
    : p === 'week' ? (def(s).sort === 'pick' ? '7 days' : 'This week') : '30 days'
/** Only these can be small; the others need the whole width. */
export const sizesOf = (w: Pick<Widget, 'type'>): Size[] => (['stat', 'upcoming', 'body'].includes(w.type) ? ['small', 'wide'] : ['wide'])
/** Blocks that are drawn in colours of their own stay as they are. */
export const canTone = (w: Pick<Widget, 'type'>) => ['stat', 'upcoming', 'macros', 'workout', 'muscles'].includes(w.type)

/** Makes a widget whose settings fit each other, whatever it was before. */
export function tidy(w: Widget): Widget {
  const size = sizesOf(w).includes(w.size) ? w.size : 'wide'
  const tone = canTone(w) && w.tone && w.tone !== 'dark' ? { tone: w.tone } : {}
  if (w.type !== 'stat' || !w.stat) return { id: w.id, type: w.type, size, ...tone }
  const s = w.stat, periods = periodsOf(s), title = w.title?.trim().slice(0, 24)
  return {
    id: w.id, type: 'stat', stat: s, size, ...tone,
    look: looksOf(s).includes(w.look!) ? w.look : 'number',
    ...(periods.length && { period: periods.includes(w.period!) ? w.period : def(s).sort === 'daily' ? 'day' as const : 'week' as const }),
    ...(title && { title }),
    ...(w.goal && def(s).step && { goal: w.goal }),
    ...((s === 'muscleSets' || s === 'muscleScore') && { muscle: w.muscle ?? 'chest' as const }),
    ...((s === 'habitStreak' || s === 'habitDays') && w.habit && { habit: w.habit }),
    ...(s === 'exercise' && { exercise: w.exercise ?? 'pushup' }),
  }
}

type Preset = Omit<Widget, 'id'>
const stat = (s: StatId, look: Look = 'number', size: Size = 'small', more: Partial<Preset> = {}): Preset => ({ type: 'stat', stat: s, look, size, ...more })
const block = (type: BlockId, size: Size = 'wide'): Preset => ({ type, size })
/** Ready to add as they are. */
export const GALLERY: { title: string; list: Preset[] }[] = [
  { title: 'Overview', list: [block('summary'), block('review')] },
  { title: 'Training', list: [
    stat('mostTrained'), stat('strongest', 'number', 'small', { tone: 'orange' }), block('workout'), stat('leastTrained'), stat('weekStreak'), block('body', 'small'), stat('workouts', 'chart'),
    block('muscles'), stat('minutes', 'chart'), stat('sets', 'ring'), stat('volume', 'chart'), stat('record'),
    stat('muscleScore', 'ring'), stat('exercise', 'chart'),
  ] },
  { title: 'Food and water', list: [
    stat('kcal', 'ring'), stat('kcalLeft', 'number', 'small', { tone: 'orange' }), block('macros'), stat('protein', 'ring'), stat('kcal', 'chart', 'small', { period: 'week' }),
    stat('carbs', 'bar'), stat('fat', 'bar'), block('water'),
  ] },
  { title: 'Body', list: [stat('weight', 'chart', 'wide'), stat('weightGoal', 'ring'), stat('steps', 'ring'), stat('bodyfat', 'chart'), stat('rhr', 'chart'), stat('hrv', 'chart'), block('mood'), stat('mood', 'chart'), stat('energy', 'chart')] },
  { title: 'Day and tasks', list: [block('goals'), block('habits'), block('upcoming', 'small'), stat('dayStreak'), stat('habitStreak', 'number', 'small', { tone: 'orange' }), stat('habitDays', 'ring'), stat('tasks', 'chart'), block('focus'), stat('focus', 'chart'), block('tasks'), block('log')] },
]

/** The Today page before anything is changed. */
export const DEFAULT_WIDGETS: Widget[] = [
  { id: 'goals', ...block('goals') }, { id: 'water', ...block('water') },
  { id: 'training', ...stat('workouts', 'chart', 'small', { title: 'Training' }) }, { id: 'protein', ...stat('protein', 'ring') },
  { id: 'habits', ...block('habits') }, { id: 'tasks', ...block('tasks') }, { id: 'log', ...block('log') },
].map((w) => tidy(w))

/** The Today page on a computer before anything is changed. */
export const DEFAULT_DESK: Widget[] = [
  { id: 'goals', ...block('goals') }, { id: 'summary', ...block('summary') },
  { id: 'training', ...stat('workouts', 'chart', 'small', { title: 'Training' }) }, { id: 'protein', ...stat('protein', 'ring') },
  { id: 'upcoming', ...block('upcoming', 'small') }, { id: 'streak', ...stat('dayStreak') },
  { id: 'tasks', ...block('tasks') }, { id: 'habits', ...block('habits') }, { id: 'log', ...block('log') }, { id: 'mood', ...block('mood') },
  { id: 'workout', ...block('workout') }, { id: 'focus', ...block('focus') }, { id: 'review', ...block('review') },
].map((w) => tidy(w))

/** New widgets go above the two long lists, where they can be seen. */
export function insert(list: Widget[], w: Widget) {
  const at = list.findLastIndex((x) => x.type !== 'tasks' && x.type !== 'log') + 1
  return list.toSpliced(at, 0, w)
}

const has = (o: object, k: unknown) => typeof k === 'string' && Object.hasOwn(o, k)
/** Checks a stored or imported layout. Undefined when there is none; an empty page is a valid choice. */
export function readWidgets(data: unknown): Widget[] | undefined {
  if (!Array.isArray(data)) return
  const seen = new Set<string>()
  const out: Widget[] = []
  for (const w of data.slice(0, 60) as Partial<Widget>[]) {
    if (!w || typeof w !== 'object' || typeof w.id !== 'string' || !w.id || seen.has(w.id)) continue
    if (w.type === 'stat' ? !has(STATS, w.stat) : !has(BLOCKS, w.type)) continue
    seen.add(w.id)
    out.push(tidy({
      id: w.id, type: w.type!, size: w.size === 'small' ? 'small' : 'wide', stat: w.stat, look: w.look, period: w.period,
      tone: has(TONES, w.tone) ? w.tone : undefined,
      title: typeof w.title === 'string' ? w.title : undefined,
      goal: typeof w.goal === 'number' && w.goal > 0 && w.goal < 1e6 ? w.goal : undefined,
      muscle: MUSCLE_IDS.includes(w.muscle!) ? w.muscle : undefined,
      habit: typeof w.habit === 'string' ? w.habit : undefined,
      exercise: typeof w.exercise === 'string' ? w.exercise : undefined,
    }))
  }
  return out
}
