import { addDays, dayOf, type Day } from './time'
import { isFirst, nextOn, repeats, seriesOf, type Repeating } from './repeat'
import { change, getState, put } from './store'
import { tickId, type Habit } from './habits'
import type { Entry, Step, Task } from './types'

/* Changes that touch a repeating entry and one of its dates at the same time. */

const find = (id: string) => getState().entries.find((e) => e.id === id)

/** Ticks a task, or takes the tick back. A repeating one leaves a finished copy behind and moves to its next date. */
export function tickTask(task: Task) {
  const now = Date.now()
  const series = find(seriesOf(task.id))
  if (task.doneAt) {
    const from = task.of && find(task.of)
    if (from && repeats(from)) change([{ ...from, day: task.day, ...(task.steps && { steps: task.steps }) }], [task.id])
    else put({ ...task, doneAt: undefined, of: undefined })
  } else if (series && repeats(series)) {
    const { repeat: _r, skip: _s, ...rest } = task
    const today = dayOf(now)
    const day = nextOn(series, addDays(task.day > today ? task.day : today, 1))
    change([{ ...rest, id: `${series.id}#${task.day}`, of: series.id, doneAt: now }, ...(day ? [{ ...series, day, ...(series.kind === 'task' && series.steps && { steps: series.steps.map((x) => ({ title: x.title })) }) }] : [])], day ? [] : [series.id])
  } else put({ ...task, doneAt: now })
}

/** The steps belong to the whole series, and start over on its next date. */
export function setSteps(task: Task, steps: Step[]) {
  const own = find(seriesOf(task.id))
  if (own?.kind === 'task') put({ ...own, steps: steps.length ? steps : undefined })
}

export function setPriority(task: Task, pri: Task['pri']) {
  const own = find(seriesOf(task.id))
  if (own?.kind === 'task') put({ ...own, pri })
}

/** Takes one date out of a series. Returns what undoes it. */
export function dropOne(series: Repeating, day: Day) {
  const next = { ...series, skip: [...(series.skip ?? []), day] }
  // Dropping the task that is due now also lets go of earlier ones that were missed.
  const due = series.kind === 'task' && day <= dayOf(Date.now())
  const first = nextOn(next, due ? addDays(day, 1) : series.day)
  if (first) put({ ...next, day: first })
  else change([], [series.id])
  return () => put(series)
}
/** Ends a series before a day. What came earlier stays. */
export function endBefore(series: Repeating, day: Day) {
  const next = { ...series, repeat: { ...series.repeat, until: addDays(day, -1) } }
  if (!isFirst(series, day, dayOf(Date.now())) && nextOn(next, series.day)) put(next)
  else change([], [series.id])
  return () => put(series)
}

export function tickHabit(h: Habit, day: Day) {
  const id = tickId(h.id, day)
  if (find(id)) return change([], [id])
  const entry: Entry = { id, kind: 'habit', habit: h.id, title: h.name, text: h.name, day, created: Date.now() }
  change([entry], [])
}
