import { ListChecks } from 'lucide-react'
import { EntryRow } from '../ui/EntryRow'
import { Empty, Section } from '../ui/kit'
import { SwipeRow } from '../ui/SwipeRow'
import { tick } from '../lib/haptics'
import { stampOf } from '../lib/parse'
import { queue } from '../lib/stats'
import { ruleInline } from '../lib/repeat'
import { setPriority, tickTask } from '../lib/series'
import { dayOf, relInline, zoned, type Day } from '../lib/time'
import type { Entry, Task } from '../lib/types'
import type { ViewProps } from './shared'

const PRI = { 1: 'bg-hot/20 text-hot-text', 2: 'bg-line text-fg', 3: 'bg-transparent text-mute' }

function TaskRow({ task, today, onOpen, onDelete }: { task: Task; today: Day; onOpen: () => void; onDelete: () => void }) {
  const done = !!task.doneAt
  const late = task.hasDue && !done && task.day < today
  return (
    <SwipeRow onDelete={onDelete}>
      <div className="flex min-h-[52px] items-stretch">
        <button role="checkbox" aria-checked={done} aria-label={task.title}
          onClick={() => { tick(12); tickTask(task) }}
          className="press grid w-12 shrink-0 place-items-center">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
            <rect x="1" y="1" width="24" height="24" rx="8" fill={done ? '#ff5500' : 'none'} stroke={done ? '#ff5500' : '#7c7c82'} strokeWidth="2" />
            {done && <path d="M7.5 13.5 11.5 17.5 18.5 9" pathLength="1" className="draw" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        </button>
        <button onClick={onOpen} className="min-w-0 flex-1 py-2 text-left">
          <span className={`block font-semibold leading-5 ${done ? 'text-mute line-through' : ''}`}>{task.title}</span>
          {task.hasDue && !done && (
            <span className={`block text-[13px] leading-[17px] ${late ? 'text-hot-text' : 'text-mute'}`}>
              {late ? 'Overdue, ' : 'Due '}{late ? relInline(task.day, today) : 'today'}{task.time ? ` ${task.time}` : ''}{task.repeat && `, ${ruleInline(task.repeat)}`}
            </span>
          )}
          {!!task.steps?.length && !done && <span className="block text-[13px] leading-[17px] text-mute">{task.steps.filter((s) => s.done).length} of {task.steps.length} {task.steps.length === 1 ? 'step' : 'steps'}</span>}
        </button>
        {!done && (
          <button aria-label={`Priority ${task.pri}. Change`} className="press grid w-12 shrink-0 place-items-center"
            onClick={() => { tick(); setPriority(task, ((task.pri % 3) + 1) as Task['pri']) }}>
            <span className={`grid size-7 place-items-center rounded-full text-[13px] font-bold ${PRI[task.pri]}`}>{task.pri}</span>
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

/** The one solid block of colour on the screen: how much of today's queue is done. */
function QueueCard({ open, done }: { open: number; done: number }) {
  const total = open + done
  return (
    <div className="mb-2 rounded-[16px] bg-gradient-to-br from-[#ff5500] to-[#d94400] p-4 text-white">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[20px] font-bold leading-6 tracking-tight"><ListChecks size={20} strokeWidth={2.5} /> Priority queue</h2>
        <p className="display text-[42px] leading-[36px]">{done}<span className="text-[26px] text-white/85"> / {total}</span></p>
      </div>
      <div className="mt-3.5 flex gap-1" aria-hidden>
        {Array.from({ length: Math.min(total, 12) || 1 }, (_, i) => (
          <i key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < Math.round((done / (total || 1)) * Math.min(total, 12)) ? 'bg-white' : 'bg-black/25'}`} />
        ))}
      </div>
    </div>
  )
}

export function Tasks({ entries, today, onOpen, onDelete }: ViewProps) {
  const { open, done } = queue(entries, today)
  return (
    <section>
      <QueueCard open={open.length} done={done.length} />
      {[...open, ...done].map((t) => (
        <TaskRow key={t.id} task={t} today={today} onOpen={() => onOpen(t)} onDelete={() => onDelete(t)} />
      ))}
      {!open.length && !done.length && <Empty>Nothing queued. Type “todo” and a task below.</Empty>}
    </section>
  )
}

export function Log({ entries, today, latest, onOpen, onDelete }: ViewProps) {
  const rows = timeline(entries, today)
  return (
    <Section title="Today’s log" aside={rows.length > 0 && `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}`}>
      {rows.map(({ entry, ts, note }) => (
        <EntryRow key={entry.id} entry={entry} today={today} time={zoned(ts).time} note={note} land={entry.id === latest}
          onOpen={() => onOpen(entry)} onDelete={() => onDelete(entry)} />
      ))}
      {!rows.length && <Empty>Nothing logged yet today. Try “2 eggs” or “leg workout 50m”.</Empty>}
    </Section>
  )
}
