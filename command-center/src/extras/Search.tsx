import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Search as Glass } from 'lucide-react'
import { tick } from '../lib/haptics'
import { search } from '../lib/search'
import { relDay } from '../lib/time'
import type { Kind } from '../lib/types'
import { useWide } from '../lib/wide'
import { Chips, Screen, useDay, useNav, type Route } from '../training/ui'
import { describe, Empty, KIND } from '../ui/kit'

const KINDS = (['food', 'workout', 'task', 'event', 'metric', 'note', 'habit'] as const).map((k) => [k, KIND[k].label] as const)
/** Pages that can be found by name too. */
const PAGES: [string, Route, string?][] = [
  ['Weekly review', { name: 'review' }], ['Focus timer', { name: 'focus' }], ['Mood and energy', { name: 'mood' }, 'feeling patterns'], ['New habit', { name: 'editHabit' }], ['Weight goal', { name: 'weightGoal' }],
  ['Customize Today', { name: 'customize' }, 'widgets layout'], ['Exercises', { name: 'library' }], ['Workouts', { name: 'workouts' }], ['Training history', { name: 'history' }], ['Progress', { name: 'progress' }, 'records strength'],
  ['Body map', { name: 'body' }, 'muscles'], ['Plan my week', { name: 'plan' }], ['Training setup', { name: 'setup' }, 'equipment'],
]
const MAX = 60

export function SearchPage() {
  const { entries, today, open } = useDay()
  const nav = useNav()
  const wide = useWide()
  const [text, setText] = useState('')
  const [kind, setKind] = useState<Kind>()
  const [at, setAt] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // The page takes the focus as it opens; the field is what you want to type in.
  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])
  const found = useMemo(() => search(entries, text, kind), [entries, text, kind])
  const q = text.trim().toLowerCase()
  const pages = kind || (!q && !wide) ? [] : PAGES.filter(([label, , more]) => `${label} ${more ?? ''}`.toLowerCase().includes(q)).slice(0, q ? 4 : 20)
  const shown = found.slice(0, MAX)
  const pick = (i: number) => {
    tick()
    if (i < pages.length) nav.replace(pages[i][1])
    else if (shown[i - pages.length]) open(shown[i - pages.length])
  }
  const key = (e: KeyboardEvent) => {
    const n = pages.length + shown.length
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') || !n) return
    e.preventDefault()
    if (e.key === 'Enter') return wide ? pick(Math.min(at, n - 1)) : input.current?.blur()
    const next = (at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
    setAt(next)
    list.current?.querySelector(`[data-at="${next}"]`)?.scrollIntoView({ block: 'nearest' })
  }
  const row = (i: number) => ({ 'data-at': i, onClick: () => pick(i), className: `press-row flex min-h-[56px] w-full items-center gap-3 rounded-[12px] px-3 py-1.5 text-left ${wide && i === at ? 'bg-line' : ''}` })
  return (
    <Screen title="Search">
      <div className="sticky top-0 z-10 -mx-4 bg-bg px-4 pb-2">
        <label className="flex h-12 items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 focus-within:border-hot"><Glass size={19} className="shrink-0 text-mute" aria-hidden />
          <input ref={input} value={text} onChange={(e) => { setText(e.target.value); setAt(0) }} onKeyDown={key} aria-label="Search" placeholder="Meals, workouts, tasks, notes, dates" type="text" enterKeyHint="search"
            autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-mute" /></label>
        <div className="pt-1"><Chips scroll name="Kind" options={KINDS} value={kind ? [kind] : []} onChange={(k) => { setKind(kind === k ? undefined : k); setAt(0) }} /></div>
      </div>
      <div ref={list}>
        {pages.length > 0 && <section aria-label="Pages" className="pb-2"><h3 className="px-3 pb-1 text-[13px] text-mute">Pages</h3>{pages.map(([label], i) => <button key={label} {...row(i)}><span className="font-semibold">{label}</span></button>)}</section>}
        {shown.length > 0 && <section aria-label="Results"><h3 className="px-3 pb-1 text-[13px] text-mute">{found.length.toLocaleString('en-GB')} {found.length === 1 ? 'entry' : 'entries'}{found.length > MAX && `, newest ${MAX}`}</h3>
          {shown.map((e, i) => {
            const { Icon } = KIND[e.kind], { title, detail } = describe(e, today)
            return (
              <button key={e.id} {...row(i + pages.length)}>
                <Icon size={18} className="shrink-0 text-hot-text" aria-label={KIND[e.kind].label} />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{title}</span><span className="block truncate text-[13px] leading-[17px] text-mute">{detail}</span></span>
                <span className="shrink-0 text-[13px] text-mute">{relDay(e.day, today)}{e.day.slice(0, 4) !== today.slice(0, 4) && ` ${e.day.slice(0, 4)}`}</span>
              </button>
            )
          })}</section>}
        {!shown.length && (q || kind) && !pages.length && <Empty>{q ? <>Nothing found for “{text.trim()}”.</> : 'None logged yet.'}</Empty>}
        {!q && !kind && !wide && <Empty>Search everything you’ve logged, by word or by date, like “pizza” or “12 mar”.</Empty>}
      </div>
    </Screen>
  )
}
