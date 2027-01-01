import { series, statsFor } from '../lib/stats'
import { addDays, startOfWeek, type Day } from '../lib/time'
import type { Entry } from '../lib/types'

// Kept apart from stats.ts, which the server's plan function uses and which must stay free of the food tables.

export const bodyWeight = (entries: Entry[]) => series(entries, 'weight').at(-1)?.value

/** Weeks in a row with at least one workout. This week counts once it has one, and doesn't break the run before that. */
export function weekStreak(entries: Entry[], today: Day) {
  const hit = (start: Day) => Array.from({ length: 7 }, (_, i) => addDays(start, i)).some((d) => d <= today && statsFor(entries, d).workouts > 0)
  const now = startOfWeek(today)
  let n = 0
  for (let w = hit(now) ? now : addDays(now, -7); hit(w); w = addDays(w, -7)) n++
  return n
}
