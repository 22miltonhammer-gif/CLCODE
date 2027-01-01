import { metricValue } from './parse'
import { shortDate, longDate, type Day } from './time'
import { METRICS, type Entry, type Kind } from './types'

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Everything about an entry that someone might look for. */
function words(e: Entry) {
  const own = e.kind === 'food' ? e.items.map((i) => `${i.name} ${i.via ?? ''}`).join(' ') : e.kind === 'workout' ? e.activity
    : e.kind === 'metric' ? `${METRICS[e.metric].label} ${metricValue(e.metric, e.value)}` : e.title
  const steps = e.kind === 'task' && e.steps ? e.steps.map((s) => s.title).join(' ') : ''
  return plain(`${own} ${e.text} ${steps} ${shortDate(e.day)} ${longDate(e.day)}`)
}
const cache = new WeakMap<Entry, string>()

/** Entries holding every word, newest first. */
export function search(entries: Entry[], query: string, kind?: Kind): Entry[] {
  const parts = plain(query).split(/\s+/).filter(Boolean)
  if (!parts.length && !kind) return []
  return entries.filter((e) => {
    if (kind && e.kind !== kind) return false
    let w = cache.get(e)
    if (w === undefined) cache.set(e, (w = words(e)))
    return parts.every((p) => w.includes(p) || (/^\d{4}-/.test(p) && e.day.startsWith(p)))
  }).sort((a, b) => order(b).localeCompare(order(a)) || b.created - a.created)
}
const order = (e: Entry): Day => `${e.day} ${e.time ?? ''}`
