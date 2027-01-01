import { useState, type RefObject } from 'react'
import { ChevronsUpDown, ArrowUp, TriangleAlert } from 'lucide-react'
import { KINDS, parse } from '../lib/parse'
import { tick } from '../lib/haptics'
import { aboutMeal, again, namedMeal, type Meal } from '../lib/meals'
import { useStore } from '../lib/store'
import { zoned } from '../lib/time'
import { useWide } from '../lib/wide'
import type { Draft, Entry, Kind } from '../lib/types'
import { KIND } from './kit'

const EXAMPLES = ['300ml milk, 2 eggs, 30g whey', 'leg workout 50m', 'meeting tomorrow at 14:00', 'todo laundry every sunday', 'water 500ml', 'weight ', 'todo ']

/** Saved meals, then lines typed before, newest first, for one-tap repeats. */
function recents(entries: Entry[], meals: Meal[]) {
  const seen = new Set(meals.slice(-3).reverse().map((m) => m.name))
  for (let i = entries.length - 1; i >= 0 && seen.size < 8; i--) {
    const e = entries[i]
    if (e.kind === 'food' || e.kind === 'workout') seen.add(e.text)
  }
  return seen.size ? [...seen] : EXAMPLES
}

export function Omnibar({ entries, input, text, setText, onLog, onFocus }: {
  entries: Entry[]; input: RefObject<HTMLInputElement | null>; onLog: (d: Draft) => void; onFocus: () => void
  text: string; setText: (t: string) => void
}) {
  const [force, setForce] = useState<Kind>()
  const [focused, setFocused] = useState(false)
  const { meals } = useStore()
  const wide = useWide()
  /** A saved meal's name stands for the meal, unless another category was picked. */
  const read = () => {
    const now = Date.now(), meal = force ? undefined : namedMeal(meals, text)
    return meal ? { draft: again(meal, zoned(now).day, now), summary: aboutMeal(meal.items), info: `Your saved meal “${meal.name}”`, warning: undefined } : parse(text, now, force)
  }
  const parsed = read()

  const change = (v: string) => {
    setText(v)
    if (!v.trim()) setForce(undefined)
  }
  const cycle = () => {
    if (!parsed) return
    tick()
    // Skip categories this text can't become, such as Body without a reading.
    let i = KINDS.indexOf(parsed.draft.kind)
    for (let n = 0; n < KINDS.length; n++) {
      const next = KINDS[++i % KINDS.length]
      if (parse(text, Date.now(), next)?.draft.kind === next) return setForce(next)
    }
  }
  const submit = () => {
    const p = read()
    if (!p) return
    tick(12)
    onLog(p.draft)
    change('')
    input.current?.blur()
  }
  const keepFocus = (e: { preventDefault(): void }) => e.preventDefault()
  const tag = parsed && KIND[parsed.draft.kind]

  const above = (parsed && tag) || focused
  const preview = (
    <>
      {parsed && tag ? (
        <div className="rise border-b border-line" aria-live="polite">
          <div className="flex h-11 items-center">
            <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={cycle}
              aria-label={`Category: ${tag.label}. Change`}
              className="press flex h-11 shrink-0 items-center gap-1.5 pl-3 pr-1 text-[14px] font-semibold">
              <span className="flex h-7 items-center gap-1.5 rounded-full bg-hot px-2.5 text-black"><tag.Icon size={14} strokeWidth={2.5} /> {tag.label} <ChevronsUpDown size={12} /></span>
            </button>
            <span className="min-w-0 truncate px-1.5 text-[14px] text-soft">{parsed.summary}</span>
          </div>
          {parsed.info && <p className="truncate px-3 pb-2 text-[13px] leading-4 text-mute">{parsed.info}</p>}
          {parsed.warning && (
            <p className="flex items-start gap-1.5 px-3 pb-2 text-[13px] leading-4 text-soft">
              <TriangleAlert size={14} className="mt-px shrink-0 text-hot-text" /> {parsed.warning}
            </p>
          )}
        </div>
      ) : focused && (
        <div className="strip rise flex gap-2 border-b border-line px-2">
          {recents(entries, meals).map((r) => (
            <button key={r} type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => { tick(); change(r) }}
              className="press grid h-11 shrink-0 place-items-center whitespace-nowrap text-[14px]"><span className="rounded-full bg-line px-3 py-1.5 text-soft">{r.trim()}</span></button>
          ))}
        </div>
      )}
    </>
  )
  return (
    <div className={wide ? 'card relative rounded-[18px] focus-within:border-hot' : 'card relative z-10 mx-3 shrink-0 overflow-hidden rounded-[20px]'}>
      {wide ? above && <div className="card absolute inset-x-0 top-[calc(100%+6px)] overflow-hidden rounded-[18px] shadow-[0_16px_48px_rgba(0,0,0,.6)] [&>div]:border-0 [&>.strip]:p-2">{preview}</div> : preview}
      <form data-draft={text || undefined} className="flex h-[56px] items-center pr-1.5" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <input ref={input} value={text} onChange={(e) => change(e.target.value)}
          onFocus={() => { setFocused(true); onFocus() }} onBlur={() => setFocused(false)}
          aria-label="Log anything" placeholder="Log food, training, tasks, events"
          type="text" enterKeyHint="done" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
          className="min-w-0 flex-1 bg-transparent h-full pl-4 text-[17px] caret-hot outline-none placeholder:text-mute" />
        {wide && !text && !focused && <kbd aria-hidden className="mr-3">/</kbd>}
        <button disabled={!parsed} aria-label="Log" onPointerDown={keepFocus} onMouseDown={keepFocus}
          className="press grid size-11 place-items-center rounded-[14px] bg-hot text-white disabled:opacity-40">
          <ArrowUp size={22} strokeWidth={2.75} />
        </button>
      </form>
    </div>
  )
}
