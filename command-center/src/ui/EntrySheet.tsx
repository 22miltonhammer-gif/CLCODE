import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { DayPicker } from '../habits/Habits'
import { tick } from '../lib/haptics'
import { parse, sumMacros } from '../lib/parse'
import { dueDay, findRule, isFirst, nextOn, repeats } from '../lib/repeat'
import { put } from '../lib/store'
import { longDate, relDay, shortDate, weekday, WEEKDAYS, type Day } from '../lib/time'
import type { Entry, Repeat } from '../lib/types'
import { describe, KIND } from './kit'
import { Sheet } from './Sheet'

const remove = 'press flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] bg-line px-2 font-semibold text-[#ff8a80]'
const UNITS = [['', 'Never'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']] as const
/** Changes the typed line, so the words and the setting always agree. */
function RepeatPicker({ text, repeat, day, onChange }: { text: string; repeat?: Repeat; day: Day; onChange: (text: string) => void }) {
  const write = (rule: string) => onChange(`${findRule(text)?.rest ?? text} ${rule}`.replace(/\s+/g, ' ').trim())
  const days = repeat?.unit === 'week' ? repeat.days! : []
  const weekly = (list: number[]) => write(`every ${[...list].sort().map((d) => WEEKDAYS[d].toLowerCase()).join(', ')}`)
  return (
    <div className="mt-3 px-5">
      <p className="text-[13px] text-mute">Repeat</p>
      <div role="group" aria-label="Repeat" className="mt-1 flex gap-1">
        {UNITS.map(([u, label]) => (
          <button key={label} type="button" aria-pressed={(repeat?.unit ?? '') === u} onClick={() => { tick(); if (u === 'week') weekly([weekday(day)]); else write(u && `every ${u}`) }}
            className={`press h-11 min-w-0 flex-auto rounded-[12px] px-1 text-[13px] font-semibold ${(repeat?.unit ?? '') === u ? 'bg-hot text-black' : 'bg-line text-soft'}`}>{label}</button>
        ))}
      </div>
      {repeat?.unit === 'week' && repeat.every === 1 && <div className="mt-1.5"><DayPicker days={days} onChange={(d) => {
        const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d]
        if (next.length) weekly(next)
      }} /></div>}
    </div>
  )
}

/** `date` is the one that was tapped, for something that repeats. */
export function EntrySheet({ entry, today, date, onClose, onDelete }: {
  entry: Entry; today: Day; date?: Day; onClose: () => void; onDelete: (date?: Day, later?: boolean) => void
}) {
  const [text, setText] = useState(entry.text)
  const series = repeats(entry) && !('doneAt' in entry && entry.doneAt) ? entry : null
  const day = series ? date ?? (series.kind === 'task' ? dueDay(series, today) : nextOn(series, today) ?? series.day) : entry.day
  const { title, detail } = describe({ ...entry, day } as Entry, today)
  const plan = (entry.kind === 'event' || (entry.kind === 'task' && !entry.doneAt)) && entry.kind
  const changed = text.trim() !== entry.text && !!text.trim()
  // Read against the time it was logged, so "yesterday" keeps meaning the same day.
  // A repeating task stays a task, whatever the rest of the line looks like.
  const read = parse(text, entry.created, plan && (series || findRule(text)) ? plan : undefined)
  const next = changed ? read : null

  const save = () => {
    if (!next) return
    const keep = entry.kind === 'task' && next.draft.kind === 'task' ? { doneAt: entry.doneAt } : {}
    const draft = { ...next.draft } as Entry
    if (entry.kind === 'task' && entry.of && draft.kind === 'task') Object.assign(draft, { repeat: undefined, of: entry.of, day: entry.day })
    else if (series && repeats(draft)) {
      draft.skip = series.skip
      // A new wording doesn't bring back an end that was set by deleting the later ones.
      if (series.repeat.until && !draft.repeat.until) draft.repeat = { ...draft.repeat, until: series.repeat.until }
      // Tasks that were already done stay done.
      if (series.kind === 'task') draft.day = nextOn(draft, series.day) ?? draft.day
    }
    put({ ...draft, ...keep, id: entry.id, created: entry.created } as Entry)
    onClose()
  }
  return (
    <Sheet title={KIND[entry.kind].label} onClose={onClose}>
      <div className="px-5 pt-1">
        <p className="text-[17px] font-semibold leading-6">{title}</p>
        <p className="text-[14px] text-mute">
          {[detail, entry.kind !== 'event' && entry.kind !== 'task' && `${relDay(entry.day, today)}${entry.time ? ` ${entry.time}` : ''}`].filter(Boolean).join(', ')}
        </p>
      </div>
      {entry.kind === 'food' && (
        <table className="mt-3 w-full text-[14px]">
          <thead className="text-left text-[13px] text-mute">
            <tr className="border-y border-line [&>th]:py-1 [&>th]:font-normal">
              <th className="pl-5">Item</th><th className="text-right">kcal</th><th className="text-right">Protein</th>
              <th className="text-right">Carbs</th><th className="pr-5 text-right">Fat</th>
            </tr>
          </thead>
          <tbody>
            {[...entry.items, { name: 'Total', qty: '', known: true, ...sumMacros(entry.items) }].map((i, k, all) => (
              <tr key={k} className={k === all.length - 1 ? 'font-semibold' : 'border-b border-line'}>
                <td className="py-2 pl-5">
                  {i.name} <span className="text-mute">{i.known ? i.qty : 'no data'}</span>
                  {'via' in i && i.via && <span className="block text-[13px] leading-4 text-mute">{i.via}</span>}
                </td>
                {[i.kcal, i.p, i.c].map((v, n) => <td key={n} className="text-right">{Math.round(v)}</td>)}
                <td className="pr-5 text-right">{Math.round(i.f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {plan && <RepeatPicker text={text} day={day} onChange={setText} repeat={read && 'repeat' in read.draft ? read.draft.repeat : undefined} />}
      {entry.kind !== 'habit' && <form className="mt-3 px-5 pt-2" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="text-[13px] text-mute" htmlFor="entry-text">What you typed</label>
        <input id="entry-text" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done"
          autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
          className="mt-1 h-12 w-full rounded-[14px] border border-line bg-bg px-4 text-[17px] outline-none focus:border-hot" />
        <p className="mt-1 min-h-5 text-[13px] text-soft">
          {next && `${KIND[next.draft.kind].label}: ${next.summary}`}
        </p>
        <div className="mt-2 flex gap-2">
          {!series && <button type="button" onClick={() => onDelete()}
            className="press flex h-12 items-center gap-1.5 rounded-[14px] bg-line px-4 font-semibold text-[#ff8a80]"><Trash2 size={17} /> Delete</button>}
          <button disabled={!next} className="press h-12 flex-1 rounded-[14px] bg-hot font-bold text-black disabled:bg-line disabled:text-mute">Save changes</button>
        </div>
      </form>}
      {entry.kind === 'habit' && <div className="px-5 pt-4"><button onClick={() => onDelete()} className={`${remove} w-full`}>Remove this tick</button></div>}
      {series && (
        <div className="mt-2 flex gap-2 px-5">
          <button onClick={() => onDelete(day)} aria-label={`Delete only ${longDate(day)}`} className={`${remove} flex-1`}><Trash2 size={17} className="shrink-0" /> Only {shortDate(day)}</button>
          <button onClick={() => (isFirst(series, day, today) ? onDelete() : onDelete(day, true))} className={`${remove} flex-1`}><Trash2 size={17} className="shrink-0" /> {isFirst(series, day, today) ? 'All of them' : 'This and later'}</button>
        </div>
      )}
    </Sheet>
  )
}
