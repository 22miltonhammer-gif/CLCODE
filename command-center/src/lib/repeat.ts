import { addDays, diffDays, isDay, MONTHS, shortDate, startOfWeek, weekday, WEEKDAYS, type Day } from './time'
import type { Event, Repeat, Task } from './types'

export type Repeating = (Event | Task) & { repeat: Repeat }
export const repeats = (e: { kind: string }): e is Repeating => 'repeat' in e && !!e.repeat

const monthEnd = (d: Day) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate()
const months = (d: Day) => +d.slice(0, 4) * 12 + +d.slice(5, 7)

/** Whether the rule lands on a day. The 31st falls on the last day of shorter months. */
export function hits(r: Repeat, d: Day) {
  if (d < r.from || (r.until && d > r.until)) return false
  if (r.unit === 'day') return diffDays(d, r.from) % r.every === 0
  if (r.unit === 'week') return !!r.days?.includes(weekday(d)) && (diffDays(startOfWeek(d), startOfWeek(r.from)) / 7) % r.every === 0
  return (months(d) - months(r.from)) % (r.unit === 'year' ? 12 * r.every : r.every) === 0
    && +d.slice(8) === Math.min(+r.from.slice(8), monthEnd(d))
}

const REACH = { day: 1, week: 7, month: 31, year: 366 }
/** Days from `start` on until one counts. Skipped days don't. */
export function nextOn(e: { repeat: Repeat; skip?: Day[] }, start: Day): Day | undefined {
  const { repeat: r, skip } = e
  let d = start > r.from ? start : r.from
  for (let left = REACH[r.unit] * (r.every + 1) + 7; left > 0; left--, d = addDays(d, 1)) {
    if (r.until && d > r.until) return
    if (!hits(r, d)) continue
    if (!skip?.includes(d)) return d
    left = REACH[r.unit] * (r.every + 1) + 7
  }
}

/**
 * The day a repeating task is due now. Missed ones don't pile up: only the latest stays open.
 * `day` on a task is the first one not dealt with yet, and on an event the first one there ever was.
 */
export function dueDay(t: Repeating, today: Day): Day {
  for (let d = today, left = REACH[t.repeat.unit] * (t.repeat.every + 1); d > t.day && left > 0; d = addDays(d, -1), left--) {
    if (hits(t.repeat, d) && !t.skip?.includes(d)) return d
  }
  return t.day
}

/** Whether nothing of it is left before a day. Missed dates of a task don't count. */
export const isFirst = (e: Repeating, day: Day, today: Day) => day <= firstOf(e, today)

/* One date of a repeating entry gets an id of its own, so lists can tell them apart. */
export const occurrence = <T extends Repeating>(e: T, day: Day): T => ({ ...e, id: `${e.id}@${day}`, day })
export const seriesOf = (id: string) => id.split('@')[0]
export const occurrenceDay = (id: string): Day | undefined => id.split('@')[1]

type Item = Event | Task
const open = (e: Item) => e.kind === 'event' || (e.hasDue && !e.doneAt)
const firstOf = (e: Repeating, today: Day) => (e.kind === 'task' ? dueDay(e, today) : e.day)

/** Events and due tasks between two days, with every date of the repeating ones. */
export function scheduled(list: Item[], from: Day, to: Day, today: Day): Item[] {
  return list.filter(open).flatMap((e) => {
    if (!repeats(e)) return e.day >= from && e.day <= to ? [e] : []
    const out: Item[] = []
    const first = firstOf(e, today)
    for (let d = first > from ? first : from; d <= to; d = addDays(d, 1)) if (hits(e.repeat, d) && !e.skip?.includes(d)) out.push(occurrence(e, d))
    return out
  })
}
/** What comes on or after a day. Repeating ones are listed once, with their next date. */
export function upcoming(list: Item[], from: Day, today: Day): Item[] {
  return list.filter(open).flatMap((e) => {
    if (!repeats(e)) return e.day >= from ? [e] : []
    const first = firstOf(e, today)
    const d = nextOn(e, first > from ? first : from)
    return d ? [occurrence(e, d)] : []
  })
}

/* ---------- words ---------- */

export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const listed = (l: string[]) => (l.length < 2 ? l.join() : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)

export function ruleLabel(r: Repeat) {
  const n = r.every
  const days = listed([...(r.days ?? [])].sort().map((d) => WEEKDAYS[d]))
  const main = r.unit === 'day' ? (n === 1 ? 'Every day' : `Every ${n} days`)
    : r.unit === 'week' ? (n > 1 ? `Every ${n} weeks on ${days}` : r.days!.length === 7 ? 'Every day' : [...r.days!].sort().join() === '0,1,2,3,4' ? 'Every weekday' : `Every ${days}`)
    : r.unit === 'month' ? `Every ${n === 1 ? 'month' : `${n} months`} on the ${ordinal(+r.from.slice(8))}`
    : `Every ${n === 1 ? 'year' : `${n} years`} on ${shortDate(r.from)}`
  return main + (r.until ? `, until ${shortDate(r.until)}${r.until.slice(0, 4) === r.from.slice(0, 4) ? '' : ` ${r.until.slice(0, 4)}`}` : '')
}
/** For the middle of a sentence. Days and months keep their capital. */
export const ruleInline = (r: Repeat) => ruleLabel(r).replace(/^E/, 'e')

/* ---------- reading ---------- */

/** What was typed about repeating, before it is tied to a date. */
type Found = { every: number; unit: Repeat['unit']; days?: number[]; dom?: number }

const WD = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)'
const FULL = '(?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)'
const SEP = String.raw`(?:\s*(?:,|&)\s*(?:and\s+)?|\s+and\s+|\s+)`
const LIST = `${WD}s?\\b(?:${SEP}${WD}s?\\b)*`
const MO = `(?:${MONTHS.join('|')})[a-z]*`
const NTH = String.raw`(\d{1,2})(?:st|nd|rd|th)`
const KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const daysIn = (s: string) => [...new Set([...s.toLowerCase().matchAll(/mon|tue|wed|thu|fri|sat|sun/g)].map((m) => KEYS.indexOf(m[0])))]
const count = (s?: string) => (!s ? 1 : /^(other|second)$/i.test(s) ? 2 : Math.max(1, Math.min(30, parseInt(s))))
const N = String.raw`(?:(other|second|2nd|\d{1,2})\s+)?`

const RULES: [RegExp, (m: RegExpExecArray) => Found][] = [
  [new RegExp(String.raw`\bevery\s+(?=(?:${NTH}|\d{1,2})\s+(?:of\s+)?${MO}\b|${MO}\.?\s+\d)`, 'i'), () => ({ every: 1, unit: 'year' })],
  [new RegExp(String.raw`\bevery\s+${NTH}\b(?!\s+${WD}\b)(?:\s+of\s+(?:the|each|every)\s+month)?`, 'i'), (m) => ({ every: 1, unit: 'month', dom: +m[1] })],
  [new RegExp(String.raw`\b(?:on\s+)?(?:the\s+)?${NTH}\s+(?:of|in)\s+(?:every|each)\s+month\b`, 'i'), (m) => ({ every: 1, unit: 'month', dom: +m[1] })],
  [new RegExp(String.raw`\b(?:every|each)\s+(${WD})\s*(?:-|–|to|through)\s*(${WD})\b`, 'i'), (m) => {
    const [a, b] = [daysIn(m[1])[0], daysIn(m[2])[0]]
    return { every: 1, unit: 'week', days: Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => (a + i) % 7) }
  }],
  [new RegExp(String.raw`\b(?:every|each)\s+${N}(${LIST})`, 'i'), (m) => ({ every: count(m[1]), unit: 'week', days: daysIn(m[2]) })],
  [new RegExp(String.raw`\b(?:every|each)\s*(?:single\s+)?${N}(day|morning|afternoon|evening|night|weekday|workday|weekend|week|month|year)s?\b(?:\s+on\s+(${LIST}))?(?:\s+on\s+the\s+${NTH})?`, 'i'), (m) => {
    const every = count(m[1]), word = m[2].toLowerCase(), days = m[3] ? daysIn(m[3]) : undefined
    return /^w(eekd|o)/.test(word) ? { every: 1, unit: 'week', days: [0, 1, 2, 3, 4] } : word === 'weekend' ? { every, unit: 'week', days: [5, 6] }
      : word === 'week' ? { every, unit: 'week', days } : word === 'month' ? { every, unit: 'month', dom: m[4] ? +m[4] : undefined }
      : word === 'year' ? { every: Math.min(5, every), unit: 'year' } : { every, unit: 'day' }
  }],
  [/\b(?:on\s+)?(?:weekdays|workdays)\b/i, () => ({ every: 1, unit: 'week', days: [0, 1, 2, 3, 4] })],
  [/\b(?:on\s+)?weekends\b/i, () => ({ every: 1, unit: 'week', days: [5, 6] })],
  [new RegExp(String.raw`\b(?:on\s+)?${FULL}(?:${SEP}${FULL})*\b`, 'i'), (m) => ({ every: 1, unit: 'week', days: daysIn(m[0]) })],
  // Two days without "every" can be one weekend away. Three are a routine.
  [new RegExp(String.raw`\b(?:on\s+)?${WD}\b(?:${SEP}${WD}\b){2,}`, 'i'), (m) => ({ every: 1, unit: 'week', days: daysIn(m[0]) })],
  // In "send weekly report" it describes the report, so only at the end or before a time.
  [/\b(daily|weekly|fortnightly|monthly|yearly|annually)\b(?=\s*$|\s+(?:at|on|from|by|starting|until|@|\d))/i, (m) => {
    const w = m[1].toLowerCase()
    return { every: w[0] === 'f' ? 2 : 1, unit: w[0] === 'd' ? 'day' : w[0] === 'm' ? 'month' : /^[wf]/.test(w) ? 'week' : 'year' }
  }],
]
/** "The first Monday of the month" can't be done, and must not turn into something else. */
const ODD = new RegExp(String.raw`\b(?:first|third|fourth|last|1st|3rd|4th)\s+${WD}\b.*\b(?:every|each|the)\s+month|\b(?:second|2nd)\s+${WD}\s+of\b|\bevery\s+(?:first|third|fourth|last|1st|3rd|4th)\s+${WD}\b|\bevery\s+(?:last|first)\s+day\b`, 'i')
const PAST = /^(?:i\s+)?(?:felt|ran|did|had|was|were|ate|drank|went|slept|been|got)\b/i

export const oddRule = (text: string) => ODD.test(text)
export function findRule(text: string): { found: Found; rest: string } | null {
  if (PAST.test(text.trim()) || ODD.test(text)) return null
  for (const [re, read] of RULES) {
    const m = re.exec(text)
    if (!m) continue
    const found = read(m)
    let rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`
    if (found.unit === 'month' && !found.dom) rest = rest.replace(new RegExp(String.raw`\b(?:on\s+)?the\s+${NTH}\b`, 'i'), (_, n: string) => { found.dom = +n; return ' ' })
    if (found.unit === 'week' && !found.days) rest = rest.replace(new RegExp(String.raw`\bon\s+(${LIST})`, 'i'), (_, l: string) => { found.days = daysIn(l); return ' ' })
    if (found.dom !== undefined && (found.dom < 1 || found.dom > 31)) return null
    return { found, rest }
  }
  return null
}

/** Ties a rule to the calendar: the first date on or after `start`. */
export function anchor(f: Found, start: Day, until?: Day): { repeat: Repeat; day: Day } | null {
  const repeat: Repeat = { every: f.every, unit: f.unit, from: start }
  if (f.unit === 'week') repeat.days = f.days ?? [weekday(start)]
  if (f.dom) {
    // The 31st has to be remembered as the 31st, also when typed in a shorter month.
    let month = start.slice(0, 7)
    while (!isDay(`${month}-${String(f.dom).padStart(2, '0')}`)) month = addDays(`${month}-01`, -1).slice(0, 7)
    repeat.from = `${month}-${String(f.dom).padStart(2, '0')}`
  }
  const day = nextOn({ repeat: { ...repeat, every: f.unit === 'day' || f.unit === 'year' ? f.every : 1 } }, start)
  if (!day || (until && day > until)) return null
  if (+day.slice(8) === +repeat.from.slice(8) || f.unit === 'week') repeat.from = day
  return { repeat: until ? { ...repeat, until } : repeat, day }
}
export function isRepeat(r: unknown): r is Repeat {
  const x = r as Repeat
  return typeof x === 'object' && x !== null && ['day', 'week', 'month', 'year'].includes(x.unit) && Number.isInteger(x.every) && x.every > 0 && x.every <= 30
    && isDay(x.from) && (x.until === undefined || isDay(x.until))
    && (x.unit !== 'week' || (Array.isArray(x.days) && x.days.length > 0 && x.days.every((d) => Number.isInteger(d) && d >= 0 && d < 7)))
}
