import { metricValue, workoutSummary } from './parse'
import { dayPercent, goals, logsToday, mealsOn, queue, series, statsFor, weeks } from './stats'
import { ruleInline, scheduled } from './repeat'
import { addDays, longDate, zoned } from './time'
import { METRICS, type Entry, type MetricName, type Targets } from './types'

export type Turn = { id: number; role: 'user' | 'assistant'; content: string; entries: string[]; at: number }
export type Problem = 'offline' | 'signin' | 'busy' | 'limit' | 'off' | 'refused' | 'failed'
export type Answer = { reply: string; entries: string[] } | { problem: Problem }

/** Keeps the shared free Netlify credits from running out, which would pause the whole site. */
export const PER_DAY = 40
const KEY = 'assistant-used'
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** What the assistant gets to see: totals, today's log, open tasks and coming events. No name, no notes. */
export function snapshot(entries: Entry[], today: string, t: Targets, now: number) {
  const s = statsFor(entries, today)
  const list = goals(entries, today, t)
  const macros = (d: string) => {
    const m = statsFor(entries, d)
    return `${Math.round(m.macros.kcal)} kcal, ${Math.round(m.macros.p)} g protein, ${Math.round(m.macros.c)} g carbs, ${Math.round(m.macros.f)} g fat, ${m.water} ml water, ${m.workouts} workouts`
  }
  const lines = [
    `Now: ${longDate(today)} ${today}, ${zoned(now).time}`,
    `Daily targets: ${t.kcal} kcal, ${t.p} g protein, ${t.c} g carbs, ${t.f} g fat, ${t.water} ml water. Training: ${t.sessions} sessions a week`,
    `Today so far: ${macros(today)}, ${s.tasksDone} tasks done. Day score ${dayPercent(list, logsToday(entries, today))}%`,
    `Training sessions this week: ${weeks(entries, today, 1)[0].sessions}`,
  ]
  const group = (title: string, items: string[]) => { if (items.length) lines.push(`${title}:`, ...items.map((i) => `- ${clip(i, 160)}`)) }
  group('Meals today', mealsOn(entries, today).slice(-12).map((e) => `${e.time ?? ''} ${e.text}`.trim()))
  group('Training, last 14 days', entries.filter((e) => e.kind === 'workout' && e.day > addDays(today, -14) && e.day <= today)
    .sort((a, b) => a.day.localeCompare(b.day)).slice(-14).map((e) => e.kind === 'workout' ? `${longDate(e.day)}: ${[e.activity, workoutSummary(e)].filter(Boolean).join(', ')}` : ''))
  group('Earlier days', Array.from({ length: 6 }, (_, i) => addDays(today, i - 6)).filter((d) => statsFor(entries, d).any).map((d) => `${longDate(d)}: ${macros(d)}`))
  group('Body', (Object.keys(METRICS) as MetricName[]).filter((m) => !['water', 'mood', 'energy', 'focus'].includes(m)).flatMap((m) => {
    const all = series(entries, m)
    const last = all.at(-1)
    return last ? [`${METRICS[m].label}: ${all.slice(-4).map((e) => `${metricValue(m, e.value)} (${longDate(e.day)})`).join(', ')}`] : []
  }))
  group('Open tasks', entries.filter((e) => e.kind === 'task' && !e.doneAt)
    .sort((a, b) => a.day.localeCompare(b.day)).slice(0, 15).map((e) => e.kind === 'task' ? `${e.title}, priority ${e.pri}${e.repeat ? `, ${ruleInline(e.repeat)}` : ''}${e.hasDue ? `, due ${longDate(e.day)}` : ''}` : ''))
  group('Done today', queue(entries, today).done.slice(0, 8).map((e) => e.title))
  group('Events, next 14 days', scheduled(entries.filter((e) => e.kind === 'event'), today, addDays(today, 14), today)
    .sort((a, b) => (a.day + (a.time ?? '')).localeCompare(b.day + (b.time ?? ''))).slice(0, 15)
    .map((e) => e.kind === 'event' ? `${longDate(e.day)}${e.time ? ` ${e.time}` : ', all day'}: ${e.title}` : ''))
  return clip(lines.join('\n'), 7900)
}

/** The last few turns, starting with the person. Suggested lines are kept so "make it 300 g" works. */
export function recent(turns: Turn[]) {
  const last = turns.slice(-7).map(({ role, content, entries }) => ({
    role, content: clip(entries.length ? `${content}\nSuggested: ${entries.join(' | ')}` : content, 2000),
  }))
  while (last[0]?.role === 'assistant') last.shift()
  return last
}

function used(today: string) {
  const [day, n] = (localStorage.getItem(KEY) ?? '').split(' ')
  return day === today ? +n || 0 : 0
}

export async function ask(turns: Turn[], log: string, today: string): Promise<Answer> {
  if (!navigator.onLine) return { problem: 'offline' }
  const n = used(today)
  if (n >= PER_DAY) return { problem: 'limit' }
  let res: Response
  try {
    res = await fetch('/api/assistant', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(50_000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ turns: recent(turns), log }),
    })
  } catch (e) {
    return { problem: e instanceof DOMException && e.name === 'TimeoutError' ? 'failed' : 'offline' }
  }
  // An expired Netlify login answers with a redirect, a refusal or a login page.
  if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) return { problem: 'signin' }
  if (res.status === 429) return { problem: 'busy' }
  const json = /json/.test(res.headers.get('content-type') ?? '')
  if (!json) return { problem: res.ok ? 'signin' : 'failed' }
  const body = await res.json().catch(() => null) as { reply?: unknown; entries?: unknown; error?: Problem } | null
  if (!res.ok) return { problem: body?.error ?? 'failed' }
  if (typeof body?.reply !== 'string') return { problem: 'failed' }
  localStorage.setItem(KEY, `${today} ${n + 1}`)
  return { reply: body.reply, entries: Array.isArray(body.entries) ? body.entries.filter((e): e is string => typeof e === 'string') : [] }
}
