import type { Training } from './data'
import { checkPlan, recentLines } from './plan'
import type { PlanDay, Prefs } from './types'
import type { Find } from './workouts'

export type PlanResult = { days: PlanDay[] } | { problem: string }
const WHY: Record<string, string> = {
  busy: 'The AI is busy right now.', off: 'The AI isn’t available right now.', refused: 'The AI didn’t answer this request.',
  invalid: 'The AI’s plan broke your rules, so it isn’t shown.',
}

/** Asks the server for a plan. The key stays there, and the answer is checked again here. */
export async function askPlan(t: Training, p: Prefs, find: Find, today: string): Promise<PlanResult> {
  if (!navigator.onLine) return { problem: 'You’re offline, and the AI needs a connection.' }
  try {
    const res = await fetch('/api/plan', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(60_000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prefs: p, recent: recentLines(t, today) }),
    })
    if (res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) return { problem: 'Your Netlify login has expired.' }
    const body = await res.json().catch(() => null) as { days?: unknown; error?: string } | null
    if (!res.ok) return { problem: WHY[body?.error ?? ''] ?? 'The AI couldn’t make a plan.' }
    if (checkPlan(body?.days, p, find).length) return { problem: WHY.invalid }
    return { days: body!.days as PlanDay[] }
  } catch {
    return { problem: 'The AI couldn’t be reached.' }
  }
}
