import { findFood, JOINED } from './foods'
import { anchor, findRule, oddRule, ruleInline, ruleLabel } from './repeat'
import { addDays, isDay, relDay, relInline, toEpoch, weekday, zoned, type Day } from './time'
import { METRICS, type Draft, type FoodItem, type Kind, type Macros, type MetricName, type Repeat, type Workout } from './types'

export type Parsed = { draft: Draft; summary: string; warning?: string; info?: string }

const num = (s: string) => parseFloat(s.replace(',', '.'))
const r1 = (n: number) => Math.round(n * 10) / 10
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const pad = (n: number) => String(n).padStart(2, '0')
const squash = (s: string) => s.replace(/\s+/g, ' ').trim()

export const sumMacros = (items: Macros[]): Macros =>
  items.reduce((a, i) => ({ kcal: a.kcal + i.kcal, p: a.p + i.p, c: a.c + i.c, f: a.f + i.f }),
    { kcal: 0, p: 0, c: 0, f: 0 })

export function minutesLabel(m: number) {
  const s = Math.round(m * 60)
  if (s % 60) return `${Math.floor(s / 60)}:${pad(s % 60)}`
  const t = s / 60
  return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${pad(t % 60)}` : ''}`
}

/* ---------- dates and times ---------- */

/** `given` is a date that was typed, unlike one worked out from the time. */
type When = { day?: Day; given?: Day; time?: string; end?: string; deadline: boolean; repeat?: Repeat; rest: string }

const WD = '(mon|tue|wed|thu|fri|sat|sun(?![ -]?dried))(?:day|s|sday|nesday|rs|rsday|urday)?'
const MO = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?'
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WD_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

function when(text: string, now: number, rules = false): When {
  const { day: today, time: nowTime } = zoned(now)
  const w: When = { deadline: /\b(deadline|due)\b/i.test(text), rest: ` ${text} ` }

  /** Runs one pattern; a truthy handler result consumes the match. */
  const take = (re: RegExp, fn: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(w.rest)
    if (m && fn(m) !== false) {
      w.rest = w.rest.slice(0, m.index) + ' ' + w.rest.slice(m.index + m[0].length)
      return true
    }
    return false
  }
  const rule = rules ? findRule(w.rest) : null
  let until: Day | undefined, tail = ''
  if (rule) {
    w.rest = rule.rest.replace(/\bstart(?:ing|s)?\b/i, ' ')
    take(/\b(?:until|till|through)\s+(.+)$/i, (m) => {
      const end = when(m[1], now)
      if (!end.given) return false
      until = end.given
      tail = `${end.time ? ` ${end.time}${end.end ? `-${end.end}` : ''}` : ''} ${end.rest}`
    })
    w.rest += tail
  }
  const by = String.raw`\b(?:(by|before|on|this|next|from|the)\s+)?`
  const mark = (m: RegExpExecArray) => {
    if (/^(by|before)$/i.test(m[1] ?? '')) w.deadline = true
  }
  /** Without a year, a date that has passed means next year. */
  const setDate = (d: number, mo: number, y?: string) => {
    const year = y ? (y.length === 2 ? 2000 + +y : +y) : +today.slice(0, 4)
    let day = `${year}-${pad(mo)}-${pad(d)}`
    if (!y && day < today) day = `${year + 1}-${pad(mo)}-${pad(d)}`
    if (!isDay(day)) return false
    w.day = day
    return true
  }

  const minuteOffset = (n: number) => {
    const z = zoned(now + n * 6e4)
    w.day = z.day
    w.time = z.time
  }
  take(/\bin\s+(\d+(?:[.,]\d+)?|an?)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|weeks?)\b/i, (m) => {
    const n = /^an?$/i.test(m[1]) ? 1 : num(m[1])
    if (/^m/i.test(m[2])) minuteOffset(n)
    else if (/^h/i.test(m[2])) minuteOffset(n * 60)
    else w.day = addDays(today, Math.round(n * (/^w/i.test(m[2]) ? 7 : 1)))
  })

  // Dates, most explicit first.
  void (
    w.day ||
    take(new RegExp(by + String.raw`(\d{4})-(\d{2})-(\d{2})\b`, 'i'), (m) => { mark(m); return setDate(+m[4], +m[3], m[2]) }) ||
    take(new RegExp(by + String.raw`(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?${MO}\b\.?(?:,?\s+(\d{4}))?`, 'i'),
      (m) => { mark(m); return setDate(+m[2], MONTH_KEYS.indexOf(m[3].toLowerCase()) + 1, m[4]) }) ||
    take(new RegExp(by + String.raw`${MO}\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?![:.]\d|\s*[ap]m\b)(?:,?\s+(\d{4}))?`, 'i'),
      (m) => { mark(m); return setDate(+m[3], MONTH_KEYS.indexOf(m[2].toLowerCase()) + 1, m[4]) }) ||
    // 8/1 and 8.1.2027 are day first. Bare 1/2, 1/4 and 3/4 are fractions unless "on" or "by" leads.
    take(new RegExp(by + String.raw`(\d{1,2})(?:/(\d{1,2})(?:/(\d{4}|\d{2}))?|\.(\d{1,2})\.(\d{4})?)(?![\d/])`, 'i'), (m) => {
      if (!m[1] && /^(1\/[2348]|2\/3|3\/4)$/.test(m[0].trim())) return false
      mark(m)
      return setDate(+m[2], +(m[3] ?? m[5]), m[4] ?? m[6])
    }) ||
    take(new RegExp(by + String.raw`(today|tonight|tomorrow|tmrw|tmr|yesterday)\b`, 'i'), (m) => {
      mark(m)
      const k = m[2].toLowerCase()
      w.day = k === 'yesterday' ? addDays(today, -1) : k.startsWith('to') && k !== 'tomorrow' ? today : addDays(today, 1)
    }) ||
    take(new RegExp(by + WD + String.raw`\b`, 'i'), (m) => {
      mark(m)
      const ahead = (WD_KEYS.indexOf(m[2].toLowerCase()) - weekday(today) + 7) % 7 || 7
      w.day = addDays(today, ahead)
    }) ||
    take(/\bnext\s+week\b/i, () => { w.day = addDays(today, 7) })
  )

  w.given = w.day

  // Times.
  const to24 = (h: string, m: string | undefined, half?: string) => {
    let hour = +h
    if (half) {
      if (hour < 1 || hour > 12) return undefined
      hour = (hour % 12) + (/p/i.test(half) ? 12 : 0)
    }
    return `${pad(hour)}:${m ?? '00'}`
  }
  if (!w.time) {
    const pre = String.raw`\b(?:(?:at|from|by|before)\s+|@\s*)?`
    const clock = String.raw`([01]?\d|2[0-3]):([0-5]\d)`
    void (
      take(new RegExp(pre + clock + String.raw`\s*(?:-|–|to|until)\s*` + clock + String.raw`(?![:\d])`, 'i'),
        (m) => { w.time = to24(m[1], m[2]); w.end = to24(m[3], m[4]) }) ||
      take(new RegExp(pre + String.raw`(\d{1,2})(?::([0-5]\d))?\s*([ap]m)?\s*(?:-|–|to|until)\s*(\d{1,2})(?::([0-5]\d))?\s*([ap]m)\b`, 'i'),
        (m) => {
          w.time = to24(m[1], m[2], m[3] ?? m[6])
          w.end = to24(m[4], m[5], m[6])
          return !!w.time && !!w.end
        }) ||
      take(new RegExp(pre + String.raw`(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\b\.?`, 'i'),
        (m) => { w.time = to24(m[1], m[2], m[3]); return !!w.time }) ||
      take(new RegExp(pre + clock + String.raw`(?![:\d])`, 'i'), (m) => { w.time = to24(m[1], m[2]) }) ||
      take(/\b(?:at|@)\s*([01]?\d|2[0-3])(?=\s*$|\s+(?!(?:kg|km|lbs?|min|m|h|x|reps?|sets?|g|%)\b)[a-z])/i,
        (m) => { w.time = to24(m[1], undefined) }) ||
      take(/\b(?:at\s+)?noon\b/i, () => { w.time = '12:00' })
    )
  }

  w.rest = squash(w.rest)
  // A bare clock time that has passed is about tomorrow; callers that log the past ignore this.
  if (rule) {
    const tied = anchor(rule.found, w.given ?? (w.time && w.time < nowTime ? addDays(today, 1) : today), until)
    if (tied) Object.assign(w, tied)
  }
  if (w.time && !w.day) w.day = w.time < nowTime ? undefined : today
  return w
}

const title = (s: string, fallback: string) =>
  cap(squash(s).replace(/^(?:at|on|by|from|to|for|and|[-,:;.@])\s+/i, '')
    .replace(/(?:\s+(?:at|on|by|from|for|before|due|and)|[\s,;:@-]+)+$/i, '').trim() || fallback)

/* ---------- food ---------- */

const UNIT_G: Record<string, number> = {
  g: 1, gr: 1, gram: 1, grams: 1, kg: 1000, mg: 0.001, ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000,
  liters: 1000, litre: 1000, litres: 1000, oz: 28.35, lb: 453.6, lbs: 453.6,
  tbsp: 15, tablespoon: 15, tablespoons: 15, tsp: 5, teaspoon: 5, teaspoons: 5,
  scoop: 30, scoops: 30, glass: 250, glasses: 250, pint: 500, pints: 500, can: -2, cans: -2, tin: -2, tins: -2, bottle: 500, bottles: 500,
  handful: 30, handfuls: 30, bowl: 300, bowls: 300, cup: -1, cups: -1,
}
const UNITS = Object.keys(UNIT_G).sort((a, b) => b.length - a.length).join('|')
const AMOUNT = String.raw`(\d+\/\d+|\d+(?:[.,]\d+)?)`
const WEIGHED = new RegExp(String.raw`(?<![\d.,/])${AMOUNT}\s*(${UNITS})\b`, 'i')
const WEIGHED_ALL = new RegExp(WEIGHED, 'gi')

function segments(text: string) {
  return text
    .replace(/\s*&\s*(?!\s*m\b|ms\b|m's\b)|\s+'?n'?\s+/gi, ' and ')
    // Holds dish names together through the split.
    .replace(JOINED, (m) => m.replace(/ (and|with) /gi, '\u0001$1\u0001'))
    // A comma between digits is a decimal comma: 1,5l
    .split(/;|\+|\n|,(?!\d)|(?<!\d),|\s+(?:and|with|plus)\s+(?!milk\b)/i)
    .flatMap((s) => {
      // "200g chicken 150g rice" has no separators, so cut before each weighed amount.
      const cuts = [...s.matchAll(WEIGHED_ALL)].map((m) => m.index)
      if (cuts.length < 2 || s.slice(0, cuts[0]).trim()) return [s]
      return cuts.map((c, i) => s.slice(c, cuts[i + 1]))
    })
    .map((s) => squash(s.replace(/\u0001/g, ' '))).filter(Boolean)
}

const NOT_MACRO = String.raw`(?!\s*(?:powder|bar|shake|yogh?urt|pudding|pancake|free|isolate|milk|cookie|ice cream|drink|oat|bread|pasta|smoothie))`
function explicitMacros(seg: string) {
  const got: Partial<Macros> = {}
  let rest = seg
  const grab = (key: keyof Macros, re: RegExp) => {
    rest = rest.replace(re, (_, n: string) => { got[key] = num(n); return ' ' })
  }
  const n = String.raw`(\d+(?:[.,]\d+)?)`
  grab('kcal', new RegExp(String.raw`${n}\s*k?cals?\b`, 'i'))
  grab('p', new RegExp(String.raw`${n}(?:\s*g?\s*(?:protein|prot)\b${NOT_MACRO}|p\b)`, 'i'))
  grab('c', new RegExp(String.raw`${n}(?:\s*g?\s*carbs?\b|c\b)`, 'i'))
  grab('f', new RegExp(String.raw`${n}(?:\s*g?\s*fats?\b${NOT_MACRO}|f\b)`, 'i'))
  return Object.keys(got).length ? { got, rest: squash(rest) } : null
}

/** `wide` also searches the USDA list, for input that is clearly about food. */
function parseFood(text: string, wide = false) {
  type Work = FoodItem & { noKcal?: boolean }
  const items: Work[] = []
  let quantified = 0
  let leftover = 0
  for (const seg of segments(text)) {
    const macros = explicitMacros(seg)
    const prev = items.at(-1)
    if (macros) {
      quantified++
      const { got, rest } = macros
      const target = !rest && prev && prev.qty === 'as entered' ? prev
        : { name: rest ? cap(rest) : 'Quick add', qty: 'as entered', known: true, kcal: 0, p: 0, c: 0, f: 0, noKcal: true }
      Object.assign(target, got)
      if (got.kcal !== undefined) target.noKcal = false
      if (target !== prev) items.push(target)
      continue
    }
    const weighed = WEIGHED.exec(seg)
    const counted = weighed ? null
      : new RegExp(String.raw`(?<![\d.,/])(${AMOUNT}|half(?:\s+an?)?|an?|one|two|three|four)\s*x?\s+(?:(?:large|small|medium|big(?!\s*mac))\s+)?(?!(?:min(?:ute)?s?|h(?:ou)?rs?|h|km|k|miles?|reps?|sets?|days?|weeks?|rounds?|laps?|pages?)\b)((?:slices?|pieces?|servings?|portions?)\b)?`, 'i').exec(seg)
    const m = weighed ?? counted
    const name = squash((m ? seg.slice(0, m.index) + ' ' + seg.slice(m.index + m[0].length) : seg).replace(/\bof\b/gi, ''))
    const hit = findFood(name, wide || (!!m && !/^an?$/i.test(m[1])))
    let amount = 1
    if (m) {
      const raw = m[1].toLowerCase()
      const words: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 }
      amount = raw.startsWith('half') ? 0.5
        : words[raw] ?? (raw.includes('/') ? +raw.split('/')[0] / (+raw.split('/')[1] || 1) : num(raw))
      if (hit) quantified++
    }
    const unit = weighed?.[2].toLowerCase()
    const qty = weighed ? `${weighed[1]} ${unit}` : `${r1(amount)}×`
    if (!hit) {
      items.push({ name: cap(name || seg), qty: m ? qty : '', known: false, kcal: 0, p: 0, c: 0, f: 0 })
      continue
    }
    leftover += hit.leftover
    const { food } = hit
    const perUnit = !unit ? food.piece : UNIT_G[unit] === -1 ? food.cup : UNIT_G[unit] === -2 ? food.can : UNIT_G[unit]
    const k = (amount * perUnit) / 100
    items.push({ name: cap(name), qty, known: true, kcal: food.kcal * k, p: food.p * k, c: food.c * k, f: food.f * k,
      ...(hit.via && { via: hit.via }),
      ...(/^(?:mineral |tap |sparkling )?water$/.test(food.name) && { water: Math.round(k * 100) }) })
  }
  const clean: FoodItem[] = items.map(({ noKcal, ...i }) => ({
    ...i, kcal: Math.round(noKcal ? i.p * 4 + i.c * 4 + i.f * 9 : i.kcal), p: r1(i.p), c: r1(i.c), f: r1(i.f),
  }))
  return { items: clean, quantified, leftover, known: clean.filter((i) => i.known).length }
}

/* ---------- workouts ---------- */

const ACTIVITIES: [RegExp, string][] = [
  [/\b(runs?|running|ran|jog(?:ging)?|parkrun)\b/i, 'Run'],
  [/\b(rides?|cycling|cycled?|bike|biking|spin(?:ning)?)\b/i, 'Ride'],
  [/\b(swim(?:ming)?|swam)\b/i, 'Swim'],
  [/\b(rowing|rowed|row|erg)\b/i, 'Row'],
  [/\b(walk(?:ing|ed)?)\b/i, 'Walk'],
  [/\b(hik(?:e|ing|ed))\b/i, 'Hike'],
  [/\b(yoga|pilates|stretch(?:ing)?|mobility)\b/i, 'Mobility'],
  [/\b(hiit|crossfit|metcon|circuits?)\b/i, 'Conditioning'],
  [/\b(football|soccer|tennis|padel|basketball|squash|badminton|volleyball|boxing|bjj|mma|climb(?:ing)?|bouldering|ski(?:ing)?|golf)\b/i, ''],
  [/\b(bench(?: press)?|squats?|deadlifts?|rdls?|overhead press|ohp|shoulder press|leg press|pull[- ]?ups?|chin[- ]?ups?|(?:pike |incline |decline )?push[- ]?ups?|dips?|curls?|lunges?|hip thrusts?|lat pulldowns?|barbell rows?|(?:side )?planks?|glute bridges?|step[- ]?ups?|kettlebell(?: swings?)?|swings?)\b/i, ''],
  [/\blegs?\b/i, 'Legs'], [/\bpush\b/i, 'Push'], [/\bpull\b/i, 'Pull'], [/\bchest\b/i, 'Chest'],
  [/\bback\b/i, 'Back'], [/\bshoulders?\b/i, 'Shoulders'], [/\barms?\b/i, 'Arms'],
  [/\b(core|abs)\b/i, 'Core'], [/\bupper(?: body)?\b/i, 'Upper body'], [/\blower(?: body)?\b/i, 'Lower body'],
  [/\bfull ?body\b/i, 'Full body'], [/\bcardio\b/i, 'Cardio'],
  [/\b(gym|weights?|lift(?:ing|ed)?|strength|workout|training)\b/i, 'Strength'],
]
/** Everyday words that only mean training next to one of these, or next to a number. */
const TRAINING = /\b(workout|training|session|gym|day)\b/i

type Work = Pick<Workout, 'activity' | 'minutes' | 'km' | 'sets' | 'reps' | 'load'> & { measured: boolean; extra: number }

function parseWorkout(text: string, force = false): Work | null {
  const found = ACTIVITIES.find(([re]) => re.test(text))
  if (!found && !force) return null
  const word = found && found[0].exec(text)![0]
  const out: Work = { activity: found ? found[1] || cap(word!.toLowerCase()) : 'Workout', measured: false, extra: 0 }
  let rest = word ? text.replace(word, ' ') : text
  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    const m = re.exec(rest)
    if (!m) return
    fn(m)
    out.measured = true
    rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length)
  }
  take(/\b(\d+)\s*[x×]\s*(\d+)\b/i, (m) => { out.sets = +m[1]; out.reps = +m[2] })
  if (!out.sets) take(/\b(\d+)\s*sets?\b/i, (m) => { out.sets = +m[1] })
  if (!out.reps) take(/\b(\d+)\s*reps?\b/i, (m) => { out.reps = +m[1] })
  take(/(?:@|\bat\s+|\b)(\d+(?:[.,]\d+)?)\s*(kg|kilos?|lbs?)\b/i,
    (m) => { out.load = r1(num(m[1]) * (/^l/i.test(m[2]) ? 0.4536 : 1)) })
  take(/\b(\d+(?:[.,]\d+)?)\s*(km|k|kilomet(?:er|re)s?|mi|miles?)\b/i,
    (m) => { out.km = Math.round(num(m[1]) * (/^mi/i.test(m[2]) ? 1.609 : 1) * 100) / 100 })
  take(/\b(\d+)\s*h(?:ours?|rs?)?\s*(\d{1,2})\s*(?:m|mins?|minutes?)?\b/i, (m) => { out.minutes = +m[1] * 60 + +m[2] })
  if (!out.minutes) take(/\b(\d+(?:[.,]\d+)?)\s*(?:h|hrs?|hours?)\b/i, (m) => { out.minutes = Math.round(num(m[1]) * 60) })
  if (!out.minutes) take(/\b(\d{1,3}):([0-5]\d)\b/, (m) => { out.minutes = +m[1] + +m[2] / 60 })
  if (!out.minutes) take(/\b(\d+(?:[.,]\d+)?)\s*(m|mins?|minutes?|meters?|metres?)\b/i, (m) => {
    // "50m" is minutes; nobody trains 400 minutes, so "swim 1000m" is metres.
    if (/^met/i.test(m[2]) || (m[2].toLowerCase() === 'm' && num(m[1]) > 300)) out.km = num(m[1]) / 1000
    else out.minutes = num(m[1])
  })
  const context = TRAINING.test(rest)
  rest = rest.replace(new RegExp(TRAINING, 'gi'), ' ').replace(/\b(in|for|at|of|a|the|my|did|done|easy|hard|morning|evening)\b/gi, ' ')
  out.extra = context ? 0 : (rest.match(/\p{L}+/gu) ?? []).length
  return out
}

export function workoutSummary(w: Pick<Workout, 'activity' | 'minutes' | 'km' | 'sets' | 'reps' | 'load'>) {
  const parts: string[] = []
  if (w.km) parts.push(`${w.km} km`)
  if (w.minutes) parts.push(minutesLabel(w.minutes))
  if (w.sets && w.reps) parts.push(`${w.sets}×${w.reps}`)
  else if (w.sets) parts.push(`${w.sets} sets`)
  else if (w.reps) parts.push(`${w.reps} reps`)
  if (w.load) parts.push(`${w.load} kg`)
  if (w.km && w.minutes && w.activity === 'Run') {
    const s = Math.round((w.minutes * 60) / w.km)
    parts.push(`${Math.floor(s / 60)}:${pad(s % 60)}/km`)
  }
  return parts.join(', ')
}

/* ---------- body stats ---------- */

const N = String.raw`[:=\s]*(\d+(?:[.,]\d+)?)\s*`
const METRIC_RE: [MetricName, RegExp][] = [
  ['weight', new RegExp(`^(?:body ?weight|weight|bw|weigh(?:ed)?(?:[- ]in)?)${N}(kg|kilos?|lbs?|pounds?)?$`, 'i')],
  ['weight', /^(\d{2,3}(?:[.,]\d+)?)\s*(kg|lbs?)$/i],
  ['hrv', new RegExp(`^hrv${N}(?:ms)?$`, 'i')],
  ['rhr', new RegExp(`^(?:rhr|resting (?:hr|heart rate|pulse))${N}(?:bpm)?$`, 'i')],
  ['steps', /^steps[:\s]*(\d+(?:[.,]\d+)?)\s*(k)?$/i],
  ['steps', /^(\d+(?:[.,]\d+)?)\s*(k)?\s*steps$/i],
  ['bodyfat', new RegExp(`^(?:body ?fat|bf)${N}%?$`, 'i')],
]
const WATER_BEFORE = /^(\d+(?:[.,]\d+)?|an?)\s*(ml|cl|dl|l|lit(?:er|re)s?|glass(?:es)?|bottles?|cups?)\s+(?:of\s+)?water$/i
const WATER_AFTER = /^water[:\s]+(\d+(?:[.,]\d+)?)\s*(ml|cl|dl|l|lit(?:er|re)s?|glass(?:es)?|bottles?|cups?)?$/i
function parseWater(text: string) {
  const t = text.replace(/^(?:drank|drink|had)\s+/i, '')
  const m = WATER_BEFORE.exec(t) ?? WATER_AFTER.exec(t)
  if (!m) return null
  const n = /^a/i.test(m[1]) ? 1 : num(m[1])
  // "water 1.5" is litres, "water 500" is ml.
  const ml = m[2] ? (/^c(?:up|ups)$/i.test(m[2]) ? 240 : UNIT_G[m[2].toLowerCase()]) : n <= 10 ? 1000 : 1
  return { metric: 'water' as const, value: Math.round(n * ml) }
}
const FEELING = /^(mood|energy)(?:\s+(?:level|is|was))?[:\s]+([1-5])(?:\s*(?:\/|of|out of)\s*5)?$/i
const FOCUS = /^(?:focus(?:ed)?|deep work)(?:\s+for)?[:\s]+(\d+(?:[.,]\d+)?)\s*(h|hrs?|hours?|m|mins?|minutes?)?\b(?:\s+(?:on\s+)?(.+))?$/i
/** What a focus session was about, if anything was typed. */
export const focusTopic = (text: string) => { const t = FOCUS.exec(squash(text))?.[3]; return t ? cap(t) : '' }
function parseMetric(text: string): { metric: MetricName; value: number } | null {
  const water = parseWater(text)
  if (water) return water
  const feeling = FEELING.exec(text)
  if (feeling) return { metric: feeling[1].toLowerCase() as 'mood' | 'energy', value: +feeling[2] }
  const focus = /\byesterday\b/i.test(text) ? null : FOCUS.exec(text)
  if (focus) {
    const value = Math.round(num(focus[1]) * (/^h/i.test(focus[2] ?? '') ? 60 : 1))
    return value >= 1 && value <= 1440 ? { metric: 'focus', value } : null
  }
  for (const [metric, re] of METRIC_RE) {
    const m = re.exec(text)
    if (!m) continue
    let value = num(m[1])
    if (metric === 'weight' && /^(l|p)/i.test(m[2] ?? '')) value *= 0.4536
    if (metric === 'steps') {
      // 10,400 and 10.400 are thousands, not decimals.
      if (/^\d{1,3}[.,]\d{3}$/.test(m[1])) value = +m[1].replace(/[.,]/, '')
      if (m[2]) value *= 1000
      value = Math.round(value)
    }
    return { metric, value: Math.round(value * 100) / 100 }
  }
  return null
}
export const metricValue = (metric: MetricName, value: number) => {
  const { digits, unit } = METRICS[metric]
  if (metric === 'focus') return minutesLabel(value)
  return `${metric === 'steps' || metric === 'water' ? value.toLocaleString('en-GB') : value.toFixed(digits)}${unit && ' ' + unit}`
}

/* ---------- routing ---------- */

const PREFIX: [Kind, RegExp][] = [
  ['task', /^(?:todo|to-do|task)\b[:\s]*/i],
  ['note', /^(?:note|idea)\b[:\s]*/i],
  ['event', /^(?:event|cal|calendar)\b[:\s]*/i],
  ['food', /^(?:food|meal|ate|eat|drank)\b[:\s]*/i],
  ['workout', /^(?:workout|activity)[:]\s*/i],
]
const TASK_VERB = /^(?:call|email|e-mail|text|message|send|buy|order|fix|update|finish|review|write|book|pay|clean|schedule|prepare|prep|submit|check|create|build|ship|plan|read|renew|cancel|reply|follow up|set up|pick up|get|make|do|ask|contact|invoice|draft|publish|remind)\b/i
const EVENT_WORD = /\b(meeting|meet|flight|appointment|appt|dentist|doctor|deadline|interview|call|standup|stand-up|conference|birthday|party|train to|lunch|dinner|brunch|concert|webinar|demo|sync|1:1|checkup|haircut|wedding|due)\b/i

export const KINDS: Kind[] = ['food', 'workout', 'event', 'task', 'metric', 'note']

/** Reads one line. `force` is the category the person picked by hand. */
export function parse(input: string, now: number, force?: Kind): Parsed | null {
  const text = squash(input)
  if (!text) return null
  const { day: today, time: nowTime } = zoned(now)

  let body = text
  let kind = force
  for (const [k, re] of PREFIX) {
    if (!re.test(text)) continue
    const stripped = text.replace(re, '')
    if (!stripped) break
    // "drank 500ml water" is hydration, not a meal.
    if (!force && k === 'food' && parseWater(stripped)) { body = stripped; break }
    if (!force || force === k) { body = stripped; kind = k }
    break
  }

  const base = { text, day: today, time: nowTime }
  const metric = !kind || kind === 'metric' ? parseMetric(body) : null
  // "weight 78kg yesterday"
  const metricWhen = !metric && (!kind || kind === 'metric') ? when(body, now) : null
  const datedMetric = metricWhen && parseMetric(metricWhen.rest)
  const m = metric ?? datedMetric
  if (m) {
    const day = metricWhen?.day && metricWhen.day < today ? metricWhen.day : today
    return {
      draft: { ...base, kind: 'metric', day, ...m },
      summary: `${METRICS[m.metric].label} ${metricValue(m.metric, m.value)}${day === today ? '' : `, ${relDay(day, today)}`}`,
    }
  }
  if (kind === 'metric') kind = undefined

  // In "5k run 22:30" the colon is a finish time, not an appointment.
  const mayRepeat = !kind || kind === 'event' || kind === 'task'
  const looksTimed = !(mayRepeat && findRule(body)) && !/\b(at|@)\s*\d{1,2}:\d/i.test(body) && /\b\d{1,3}:[0-5]\d\b/.test(body) &&
    /\b\d+(?:[.,]\d+)?\s*(?:km|k|mi|miles?)\b/i.test(body) && !!parseWorkout(body)
  const w = looksTimed && kind !== 'event'
    ? { ...when(body.replace(/\b\d{1,3}:[0-5]\d\b/, ''), now), rest: '' } : when(body, now, mayRepeat)
  if (looksTimed) w.rest = body.replace(/\b(yesterday|today)\b/i, ' ')
  const dated = !!(w.day || w.time)
  const future = (w.day ?? today) > today || (!!w.time && !!w.day && w.day === today && w.time > nowTime)

  /** Things that already happened: keep a past or same-day stamp. */
  const past = () => {
    const day = w.day && w.day <= today ? w.day : today
    return { text, day, time: w.time ?? (day === today ? nowTime : undefined) }
  }
  const onDay = (day: Day) => (day === today ? '' : `, ${relDay(day, today)}`)

  const asFood = (): Parsed => {
    const f = parseFood(w.rest || body, true)
    const t = sumMacros(f.items)
    const via = f.items.flatMap((i) => i.via ?? [])
    const missing = f.items.filter((i) => !i.known).map((i) => i.name)
    const stamp = past()
    return {
      draft: { ...stamp, kind: 'food', items: f.items },
      summary: `${t.kcal} kcal, ${Math.round(t.p)} g protein${onDay(stamp.day)}`,
      warning: missing.length ? `No data for ${missing.join(', ')}. Add macros, like “600kcal 35p”.` : undefined,
      info: via.length ? `Matched to ${via.join(' and ')}` : undefined,
    }
  }
  const asWorkout = (): Parsed => {
    const { measured: _m, extra: _e, ...work } = parseWorkout(w.rest || body, true)!
    const stamp = past()
    return {
      draft: { ...stamp, kind: 'workout', ...work },
      summary: [work.activity, workoutSummary(work)].filter(Boolean).join(', ') + onDay(stamp.day),
    }
  }
  const repeating = (r: Repeat, day: Day) => `${ruleLabel(r)}, first ${relInline(day, today)}`
  const odd = mayRepeat && oddRule(body) ? 'Comet can’t repeat on “the first Monday” yet. Try a date, like “every month on the 1st”.' : undefined
  const asEvent = (): Parsed => {
    // A bare time that has already passed today is about tomorrow.
    const day = w.day ?? (w.time ? addDays(today, 1) : today)
    const deadline = w.deadline || undefined
    const repeat = w.repeat && { repeat: w.repeat }
    const name = title(w.rest.replace(/^(?:deadline|due)\b[:\s]*(?=\S)/i, ''), deadline ? 'Deadline' : 'Event')
    return {
      draft: { text, kind: 'event', title: name, day, time: w.time, end: w.end, deadline, ...repeat },
      warning: odd,
      summary: w.repeat ? `${repeating(w.repeat, day)}${w.time ? `, ${w.time}${w.end ? `–${w.end}` : ''}` : ''}` : `${relDay(day, today)}${w.time ? ` ${w.time}${w.end ? `–${w.end}` : ''}` : ', all day'}${deadline ? ', deadline' : ''}`,
    }
  }
  const asTask = (): Parsed => {
    let pri: 1 | 2 | 3 = 2
    const rest = w.rest
      .replace(/(?:^|\s)(?:!{1,3}|p1|urgent|asap)(?=\s|$)/i, () => { pri = 1; return ' ' })
      .replace(/(?:^|\s)(?:p3|low prio(?:rity)?)(?=\s|$)/i, () => { pri = 3; return ' ' })
      .replace(/(?:^|\s)p2(?=\s|$)/i, ' ')
    const day = w.day ?? (w.time ? addDays(today, 1) : today)
    return {
      draft: { text, kind: 'task', title: title(rest, 'Task'), pri, day, time: w.time, hasDue: dated, ...(w.repeat && { repeat: w.repeat }) },
      warning: odd,
      summary: w.repeat ? `Priority ${pri}, ${ruleInline(w.repeat)}${w.time ? ` at ${w.time}` : ''}, first ${relInline(day, today)}` : `Priority ${pri}${dated ? `, due ${relDay(day, today)}${w.time ? ` ${w.time}` : ''}` : ''}`,
    }
  }
  const asNote = (): Parsed => ({ draft: { ...base, kind: 'note', title: cap(body) }, summary: 'Saved to today’s timeline' })

  // Something that comes back is a plan, never a log. Chores go to the queue, appointments to the agenda.
  if (!kind && w.repeat) {
    const work = parseWorkout(w.rest)
    return !TASK_VERB.test(body) && (w.time || EVENT_WORD.test(w.rest) || (work && work.extra === 0)) ? asEvent() : asTask()
  }
  switch (kind) {
    case 'food': return asFood()
    case 'workout': return asWorkout()
    case 'event': return asEvent()
    case 'task': return asTask()
    case 'note': return asNote()
  }

  if (TASK_VERB.test(body)) return w.time && future && EVENT_WORD.test(body) ? asEvent() : asTask()
  if (dated && EVENT_WORD.test(w.rest || body)) return asEvent()
  const futureDay = (w.day ?? today) > today
  if (!futureDay) {
    const f = parseFood(w.rest || body)
    const work = parseWorkout(w.rest || body)
    // "dips 20kg" is a set, even though the USDA list has dips.
    if (f.quantified && f.known && (!work || f.items.some((i) => i.known && !i.via))) return asFood()
    if (work && !future && (work.measured || work.extra === 0)) return asWorkout()
    if (!future && f.known && f.known === f.items.length && f.leftover === 0) return asFood()
  }
  if (dated || EVENT_WORD.test(body)) return asEvent()
  return asNote()
}

/** Epoch for sorting the timeline. */
export const stampOf = (e: { day: Day; time?: string }) => toEpoch(e.day, e.time ?? '00:00')
