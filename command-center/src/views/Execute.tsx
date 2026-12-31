import { memo } from 'react'
import { EntryRow } from '../ui/EntryRow'
import { Empty, Section } from '../ui/kit'
import { SwipeRow } from '../ui/SwipeRow'
import { tick } from '../lib/haptics'
import { stampOf } from '../lib/parse'
import { queue } from '../lib/stats'
import { put } from '../lib/store'
import { dayOf, relDay, zoned, type Day } from '../lib/time'
import type { Entry, Task } from '../lib/types'
import type { ViewProps } from './shared'

const PRI = { 1: 'border-amber text-amber', 2: 'border-edge text-soft', 3: 'border-line text-mute' }

function TaskRow({ task, today, onOpen, onDelete }: { task: Task; today: Day; onOpen: () => void; onDelete: () => void }) {
  const done = !!task.doneAt
  const late = task.hasDue && !done && task.day < today
  return (
    <SwipeRow onDelete={onDelete}>
      <div className="flex min-h-12 items-stretch">
        <button role="checkbox" aria-checked={done} aria-label={task.title}
          onClick={() => { tick(12); put({ ...task, doneAt: done ? undefined : Date.now() }) }}
          className="press grid w-12 shrink-0 place-items-center">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className={done ? 'text-emerald' : 'text-mute'}>
            <rect x="1" y="1" width="20" height="20" stroke="currentColor" strokeWidth="1.5" />
            {done && <path d="M5.5 11.5 9.5 15.5 16.5 7" pathLength="1" className="draw" stroke="currentColor" strokeWidth="2.5" />}
          </svg>
        </button>
        <button onClick={onOpen} className="press-row min-w-0 flex-1 py-1.5 text-left">
          <span className={`block font-medium leading-[19px] ${done ? 'text-mute line-through' : ''}`}>{task.title}</span>
          {task.hasDue && !done && (
            <span className={`block text-[13px] leading-[17px] ${late ? 'text-amber' : 'text-mute'}`}>
              {late ? 'Overdue, ' : 'Due '}{late ? relDay(task.day, today).toLowerCase() : 'today'}{task.time ? ` ${task.time}` : ''}
            </span>
          )}
        </button>
        {!done && (
          <button aria-label={`Priority ${task.pri}. Change`} className="press grid w-12 shrink-0 place-items-center"
            onClick={() => { tick(); put({ ...task, pri: ((task.pri % 3) + 1) as 1 | 2 | 3 }) }}>
            <span className={`num grid size-6 place-items-center border text-[12px] ${PRI[task.pri]}`}>{task.pri}</span>
          </button>
        )}
      </div>
    </SwipeRow>
  )
}

/** Everything typed, trained, eaten or completed today, newest first. */
function timeline(entries: Entry[], today: Day) {
  const rows: { entry: Entry; ts: number; note?: string }[] = []
  for (const entry of entries) {
    if (entry.kind === 'task' && entry.doneAt && dayOf(entry.doneAt) === today) rows.push({ entry, ts: entry.doneAt })
    else if (entry.kind === 'task' || entry.kind === 'event') {
      if (dayOf(entry.created) === today)
        rows.push({ entry, ts: entry.created, note: entry.kind === 'task' ? 'Added to the queue' : undefined })
    } else if (entry.day === today) rows.push({ entry, ts: entry.time ? stampOf(entry) : entry.created })
  }
  return rows.sort((a, b) => b.ts - a.ts || b.entry.created - a.entry.created)
}

export const Execute = memo(function Execute({ entries, today, latest, onOpen, onDelete }: ViewProps) {
  const { open, done } = queue(entries, today)
  const rows = timeline(entries, today)
  return (
    <>
      <Section title="Priority queue" aside={open.length + done.length > 0 && `${done.length}/${open.length + done.length} done`}>
        {[...open, ...done].map((t) => (
          <TaskRow key={t.id} task={t} today={today} onOpen={() => onOpen(t)} onDelete={() => onDelete(t)} />
        ))}
        {!open.length && !done.length && <Empty>Nothing queued. Type “todo” and a task below.</Empty>}
      </Section>
      <Section title="Today’s log" aside={rows.length > 0 && rows.length}>
        {rows.map(({ entry, ts, note }) => (
          <EntryRow key={entry.id} entry={entry} today={today} time={zoned(ts).time} note={note} land={entry.id === latest}
            onOpen={() => onOpen(entry)} onDelete={() => onDelete(entry)} />
        ))}
        {!rows.length && <Empty>Nothing logged yet today. Try “2 eggs” or “leg workout 50m”.</Empty>}
      </Section>
    </>
  )
})
