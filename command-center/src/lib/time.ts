/** All days and clock times in the app are Central European wall time, wherever the phone is. */
export const ZONE = 'Europe/Berlin'
export const YEAR = 2027

/** 'YYYY-MM-DD' */
export type Day = string

const wall = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
})
const zoneName = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, timeZoneName: 'short' })

export function zoned(ts: number) {
  const p: Record<string, string> = {}
  for (const { type, value } of wall.formatToParts(ts)) p[type] = value
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, sec: p.second }
}
export const dayOf = (ts: number): Day => zoned(ts).day

export function zoneLabel(ts: number) {
  const name = zoneName.formatToParts(ts).find((p) => p.type === 'timeZoneName')?.value ?? 'CET'
  return name === 'GMT+2' ? 'CEST' : name === 'GMT+1' ? 'CET' : name
}

/** Wall time to epoch. Two passes settle the offset around clock changes. */
export function toEpoch(day: Day, time: string) {
  const target = Date.parse(`${day}T${time}:00Z`)
  let ts = target
  for (let i = 0; i < 2; i++) {
    const z = zoned(ts)
    ts += target - Date.parse(`${z.day}T${z.time}:00Z`)
  }
  return ts
}

const utc = (d: Day) => Date.parse(`${d}T00:00:00Z`)
export const addDays = (d: Day, n: number): Day =>
  new Date(utc(d) + n * 864e5).toISOString().slice(0, 10)
export const diffDays = (a: Day, b: Day) => Math.round((utc(a) - utc(b)) / 864e5)
/** 0 = Monday */
export const weekday = (d: Day) => (new Date(utc(d)).getUTCDay() + 6) % 7
export const startOfWeek = (d: Day) => addDays(d, -weekday(d))

export const isDay = (d: unknown): d is Day =>
  typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().slice(0, 10) === d
export const isTime = (t: unknown): t is string =>
  typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const shortDate = (d: Day) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`
export const longDate = (d: Day) => `${WEEKDAYS[weekday(d)]} ${shortDate(d)}`
export function relDay(d: Day, today: Day) {
  const n = diffDays(d, today)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : longDate(d)
}
/** For the middle of a sentence: "today", but still "Thu 1 Apr". */
export const relInline = (d: Day, today: Day) => relDay(d, today).replace(/^(Today|Tomorrow|Yesterday)$/, (x) => x.toLowerCase())
