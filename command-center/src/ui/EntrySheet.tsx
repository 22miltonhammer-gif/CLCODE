import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { parse, sumMacros } from '../lib/parse'
import { put } from '../lib/store'
import { relDay, type Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { describe, KIND } from './kit'
import { Sheet } from './Sheet'

export function EntrySheet({ entry, today, onClose, onDelete }: {
  entry: Entry; today: Day; onClose: () => void; onDelete: () => void
}) {
  const [text, setText] = useState(entry.text)
  const { title, detail } = describe(entry, today)
  const changed = text.trim() !== entry.text && !!text.trim()
  // Read against the time it was logged, so "yesterday" keeps meaning the same day.
  const next = changed ? parse(text, entry.created) : null

  const save = () => {
    if (!next) return
    const keep = entry.kind === 'task' && next.draft.kind === 'task' ? { doneAt: entry.doneAt } : {}
    put({ ...next.draft, ...keep, id: entry.id, created: entry.created } as Entry)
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
      <form className="mt-3 px-5 pt-2" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="text-[13px] text-mute" htmlFor="entry-text">What you typed</label>
        <input id="entry-text" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done"
          autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
          className="mt-1 h-12 w-full rounded-[14px] border border-line bg-bg px-4 text-[17px] outline-none focus:border-hot" />
        <p className="mt-1 min-h-5 text-[13px] text-soft">
          {next && `${KIND[next.draft.kind].label}: ${next.summary}`}
        </p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={onDelete}
            className="press flex h-12 items-center gap-1.5 rounded-[14px] bg-line px-4 font-semibold text-[#ff8a80]"><Trash2 size={17} /> Delete</button>
          <button disabled={!next} className="press h-12 flex-1 rounded-[14px] bg-hot font-bold text-black disabled:bg-line disabled:text-mute">Save changes</button>
        </div>
      </form>
    </Sheet>
  )
}
