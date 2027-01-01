import { zoned } from './time'
import type { Entry } from './types'

/**
 * A running focus timer. Only points in time are kept, so it is right again after a reload,
 * a locked phone or a closed app. `left` is set while it is paused.
 */
export type Focus = { started: number; minutes: number; end: number; left?: number; topic?: string }

export const startAt = (now: number, minutes: number, topic?: string): Focus => ({ started: now, minutes, end: now + minutes * 6e4, ...(topic?.trim() && { topic: topic.trim().slice(0, 80) }) })
export const leftOf = (f: Focus, now: number) => Math.max(0, f.left ?? f.end - now)
export const pause = (f: Focus, now: number): Focus => (f.left === undefined ? { ...f, left: leftOf(f, now) } : f)
export const resume = (f: Focus, now: number): Focus => {
  if (f.left === undefined) return f
  const { left, ...rest } = f
  return { ...rest, end: now + left }
}
export const isOver = (f: Focus, now: number) => f.left === undefined && now >= f.end
/** Whole minutes worked. */
export const workedOf = (f: Focus, now: number) => Math.floor((f.minutes * 6e4 - leftOf(f, now)) / 6e4)

/** What goes in the log. The id is tied to the start, so two open windows can't log one session twice. */
export function focusEntry(f: Focus, now: number): Entry | null {
  const value = workedOf(f, now)
  if (value < 1) return null
  const at = isOver(f, now) ? f.end : now
  const { day, time } = zoned(at)
  return { id: `focus-${f.started}`, created: at, kind: 'metric', metric: 'focus', value, day, time, text: `focus ${value}m${f.topic ? ` ${f.topic}` : ''}` }
}
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export function readFocus(data: unknown): Focus | null {
  const f = data as Focus
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (!f || typeof f !== 'object' || !ok(f.started) || !ok(f.end) || !ok(f.minutes) || f.minutes < 1 || f.minutes > 600 || (f.left !== undefined && !ok(f.left))) return null
  return { started: f.started, end: f.end, minutes: f.minutes, ...(f.left !== undefined && { left: f.left }), ...(typeof f.topic === 'string' && { topic: f.topic }) }
}
