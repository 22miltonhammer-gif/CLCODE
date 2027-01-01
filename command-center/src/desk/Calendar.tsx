import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Flag, Repeat } from 'lucide-react'
import { minutesOf, monthDays, movedTo, place, resized, timeOf, type Placed } from '../lib/line'
import { scheduled, seriesOf, upcoming } from '../lib/repeat'
import { put } from '../lib/store'
import { addDays, longDate, relDay, relInline, shortDate, startOfWeek, WEEKDAYS, zoned, type Day } from '../lib/time'
import type { Event, Task } from '../lib/types'
import { useDay, useNav } from '../training/ui'
import { useClock } from '../ui/hooks'
import { Empty, iconButton, Segmented } from '../ui/kit'
import type { ViewProps } from '../views/shared'

type Item = Event | Task
const HOUR = 52, FULL = 24 * 60
const FULLMONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const monthName = (d: Day) => `${FULLMONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`
const firstOf = (d: Day) => `${d.slice(0, 7)}-01`
const shiftMonth = (d: Day, n: number) => { const m = +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1 + n; return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01` }
const byTime = (a: Item, b: Item) => a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '')
const snap = (m: number, to: number) => Math.max(0, Math.min(FULL, Math.round(m / to) * to))
const isOver = (e: Item, today: Day, now: string) => e.day < today || (e.day === today && !!e.time && (('end' in e && e.end && e.end > e.time && e.end) || e.time) < now)
const look = (e: Item, over: boolean) => over ? 'bg-line text-mute' : e.kind === 'task' ? 'border border-hot/60 bg-[#2a1b12] text-peach' : e.deadline ? 'bg-hot text-black' : 'bg-[#4a2410] text-[#ffd3b5]'

/** Moving and lengthening by hand. Both can be undone. */
function useEdits() {
  const { today, say } = useDay()
  const keep = (next: Item, was: Item, text: string) => { put(next); say(text, () => put(was)) }
  return {
    move: (e: Item, day: Day, time = e.time) => { if (day !== e.day || time !== e.time) keep(movedTo(e, day, time), e, `Moved to ${relInline(day, today)}${time ? ` at ${time}` : ''}`) },
    size: (e: Event, end: string) => { if (end !== e.end) keep(resized(e, end), e, `Now until ${end}`) },
  }
}

/** A small label for a day's box. It can be dragged to another box. */
function Chip({ e, over, latest, onOpen, onDrop }: { e: Item; over: boolean; latest: boolean; onOpen: () => void; onDrop: (day: Day) => void }) {
  const from = useRef<{ x: number; y: number } | null>(null)
  const target = useRef<HTMLElement | null>(null)
  const dragged = useRef(false)
  const mark = (el: HTMLElement | null) => {
    if (target.current === el) return
    target.current?.classList.remove('drop')
    el?.classList.add('drop')
    target.current = el
  }
  const end = (drop: boolean) => (p: PointerEvent<HTMLElement>) => {
    const day = target.current?.dataset.day
    p.currentTarget.style.cssText = ''
    mark(null)
    from.current = null
    if (drop && day && dragged.current) onDrop(day)
  }
  return (
    <button onClick={() => { if (!dragged.current) onOpen() }}
      onPointerDown={(p) => { dragged.current = false; if (p.button || p.pointerType === 'touch' || e.repeat) return; from.current = { x: p.clientX, y: p.clientY }; p.currentTarget.setPointerCapture(p.pointerId) }}
      onPointerMove={(p) => {
        if (!from.current) return
        const dx = p.clientX - from.current.x, dy = p.clientY - from.current.y
        if (!dragged.current && Math.hypot(dx, dy) < 5) return
        dragged.current = true
        p.currentTarget.style.cssText = `transform:translate(${dx}px,${dy}px);z-index:30;pointer-events:none;opacity:.85;position:relative`
        mark(document.elementFromPoint(p.clientX, p.clientY)?.closest<HTMLElement>('[data-day]') ?? null)
      }}
      onPointerUp={end(true)} onPointerCancel={end(false)}
      title={e.repeat ? 'Repeats. Open it to change when.' : undefined}
      className={`flex h-[22px] w-full touch-auto items-center gap-1 overflow-hidden rounded-[6px] px-1.5 text-left text-[12px] font-semibold leading-4 hover:brightness-125 ${look(e, over)} ${latest ? 'land' : ''}`}>
      {(e.kind === 'task' || e.deadline) && <Flag size={10} strokeWidth={2.75} className="shrink-0" aria-label={e.kind === 'task' ? 'Task due' : 'Deadline'} />}
      {e.time && <span className="shrink-0 font-normal">{e.time}</span>}<span className="truncate">{e.title}</span>
    </button>
  )
}

/* ---------- week ---------- */

type Draft = { kind: 'new' | 'move' | 'size'; id?: string; day: Day; from: number; to: number }

function NowLine() {
  const { time } = zoned(useClock())
  return <div aria-hidden className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-hot" style={{ top: (minutesOf(time) / 60) * HOUR - 1 }}><i className="absolute -left-1 -top-[3px] size-2 rounded-full bg-hot" /></div>
}

function Week({ days, items, today, latest, onOpen, onDay }: { days: Day[]; items: Item[]; today: Day; latest: string | null; onOpen: (e: Item) => void; onDay: (d: Day) => void }) {
  const nav = useNav()
  const edits = useEdits()
  const scroll = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const grab = useRef<{ x: number; y: number; at: number; day: number; item?: Placed<Item>; kind: Draft['kind'] } | null>(null)
  const dragged = useRef(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const now = zoned(Date.now()).time
  useLayoutEffect(() => { scroll.current!.scrollTop = HOUR * 7 - 12 }, [])

  const at = (p: { clientX: number; clientY: number }) => {
    const box = body.current!.getBoundingClientRect()
    return { day: Math.max(0, Math.min(days.length - 1, Math.floor(((p.clientX - box.left) / box.width) * days.length))), m: ((p.clientY - box.top) / HOUR) * 60 }
  }
  const down = (p: PointerEvent<HTMLElement>) => {
    dragged.current = false
    if (p.button || p.pointerType === 'touch') return
    const el = p.target as HTMLElement, hit = el.closest<HTMLElement>('[data-item]')
    const { day, m } = at(p)
    const item = hit ? days.flatMap((d) => place(items.filter((e) => e.day === d))).find((x) => x.item.id === hit.dataset.item) : undefined
    // Repeating ones are changed in their own window, where it's clear what happens to the others.
    if (hit && (!item || item.item.repeat)) return
    grab.current = { x: p.clientX, y: p.clientY, at: m, day, item, kind: !item ? 'new' : el.closest('[data-size]') ? 'size' : 'move' }
    body.current!.setPointerCapture(p.pointerId)
  }
  const move = (p: PointerEvent<HTMLElement>) => {
    const g = grab.current
    if (!g || (!dragged.current && Math.hypot(p.clientX - g.x, p.clientY - g.y) < 5)) return
    dragged.current = true
    const { day, m } = at(p)
    if (g.kind === 'new') {
      const a = Math.floor(g.at / 15) * 15, b = snap(m, 15)
      return setDraft({ kind: 'new', day: days[g.day], from: Math.min(a, b), to: Math.max(a + 15, b) })
    }
    const it = g.item!
    if (g.kind === 'size') return setDraft({ kind: 'size', id: it.item.id, day: it.item.day, from: it.from, to: Math.max(it.from + 15, snap(m, 15)) })
    const from = Math.min(FULL - 15, snap(it.from + m - g.at, 15))
    setDraft({ kind: 'move', id: it.item.id, day: days[day], from, to: Math.min(FULL, from + it.to - it.from) })
  }
  const up = () => {
    const g = grab.current, d = draft
    grab.current = null
    setDraft(null)
    if (!g) return
    if (!dragged.current) {
      if (g.item) return onOpen(g.item.item)
      const from = Math.min(FULL - 60, Math.floor(g.at / 30) * 30)
      return nav.push({ name: 'newEvent', day: days[g.day], time: timeOf(from), end: timeOf((from + 60) % FULL) })
    }
    if (!d) return
    if (d.kind === 'new') nav.push({ name: 'newEvent', day: d.day, time: timeOf(d.from), end: timeOf(d.to % FULL) })
    else if (d.kind === 'move') edits.move(g.item!.item, d.day, timeOf(d.from))
    else edits.size(g.item!.item as Event, timeOf(d.to % FULL))
  }
  useEffect(() => {
    if (!draft) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { grab.current = null; setDraft(null) } }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [draft])

  const cols = { gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }
  return (
    <div ref={scroll} className="card relative min-h-0 flex-1 overflow-y-auto" role="region" aria-label="Week">
      <div className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="grid" style={cols}>
          <span />
          {days.map((d, i) => (
            <button key={d} onClick={() => onDay(d)} aria-label={`${longDate(d)}, ${items.filter((e) => e.day === d).length} scheduled`} className="flex h-14 flex-col items-center justify-center border-l border-line hover:bg-line">
              <span className={`text-[12px] leading-4 ${d === today ? 'text-hot-text' : 'text-mute'}`}>{WEEKDAYS[(i + (days.length === 1 ? WEEKDAYS.indexOf(longDate(d).slice(0, 3)) : 0)) % 7]}</span>
              <span className={`grid h-7 min-w-7 place-items-center rounded-full px-1 text-[17px] font-bold ${d === today ? 'bg-hot text-black' : ''}`}>{+d.slice(8)}</span>
            </button>
          ))}
        </div>
        <div className="grid border-t border-line" style={cols}>
          <span className="self-center pr-2 text-right text-[11px] leading-3 text-mute">All day</span>
          {days.map((d) => (
            <div key={d} data-day={d} className="min-h-[30px] space-y-0.5 border-l border-line p-1" onClick={(e) => { if (e.target === e.currentTarget) nav.push({ name: 'newEvent', day: d }) }}>
              {items.filter((e) => e.day === d && !e.time).map((e) => <Chip key={e.id} e={e} over={isOver(e, today, now)} latest={seriesOf(e.id) === latest} onOpen={() => onOpen(e)} onDrop={(to) => edits.move(e, to)} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="grid" style={{ ...cols, height: HOUR * 24 }}>
        <div className="relative" aria-hidden>{Array.from({ length: 23 }, (_, h) => <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] leading-3 text-mute" style={{ top: (h + 1) * HOUR }}>{timeOf((h + 1) * 60)}</span>)}</div>
        <div ref={body} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { grab.current = null; setDraft(null) }}
          onClick={(c) => { if ((c.nativeEvent as unknown as globalThis.PointerEvent).pointerType === 'touch') { const { day, m } = at(c), from = Math.min(FULL - 60, Math.floor(m / 30) * 30); nav.push({ name: 'newEvent', day: days[day], time: timeOf(from), end: timeOf((from + 60) % FULL) }) } }}
          className="relative grid" style={{ gridColumn: '2 / -1', gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`, background: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, var(--color-line) ${HOUR - 1}px ${HOUR}px)` }}>
          {days.map((d) => (
            <div key={d} className={`relative border-l border-line ${d === today ? 'bg-hot/[.05]' : ''}`}>
              {d === today && <NowLine />}
              {place(items.filter((e) => e.day === d)).map(({ item: e, from, to, lane, lanes }) => {
                const over = isOver(e, today, now), tall = to - from >= 45
                return (
                  <button key={e.id} data-item={e.id} onClick={(c) => { c.stopPropagation(); if (!dragged.current) onOpen(e) }} title={e.repeat ? 'Repeats. Open it to change when.' : undefined}
                    aria-label={`${e.title}, ${longDate(d)} ${e.time}${'end' in e && e.end ? ` to ${e.end}` : ''}`}
                    className={`absolute z-10 flex flex-col overflow-hidden rounded-[8px] px-1.5 py-1 text-left text-[13px] leading-4 outline-offset-0 hover:brightness-125 ${look(e, over)} ${draft?.id === e.id ? 'opacity-35' : ''} ${seriesOf(e.id) === latest ? 'land' : ''}`}
                    style={{ top: (from / 60) * HOUR + 1, height: ((to - from) / 60) * HOUR - 2, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                    <span className={`flex min-w-0 max-w-full items-center gap-1 font-semibold`}>
                      {(e.kind === 'task' || e.deadline) && <Flag size={11} strokeWidth={2.75} className="shrink-0" aria-hidden />}<span className={tall && lanes === 1 ? 'line-clamp-2 min-w-0 break-words' : 'truncate'}>{e.title}</span>{e.repeat && lanes === 1 && <Repeat size={11} className="shrink-0" aria-hidden />}
                    </span>
                    {tall && <span className="block max-w-full truncate text-[12px] opacity-80">{e.time}{'end' in e && e.end && ` to ${e.end}`}</span>}
                    {e.kind === 'event' && !e.repeat && <i data-size className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize" />}
                  </button>
                )
              })}
              {draft?.day === d && (
                <div className="pointer-events-none absolute inset-x-0.5 z-20 rounded-[8px] border-2 border-hot bg-hot/25 px-2 py-0.5 text-[12px] font-bold" style={{ top: (draft.from / 60) * HOUR, height: ((draft.to - draft.from) / 60) * HOUR }}>{timeOf(draft.from)} to {timeOf(draft.to % FULL)}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- month ---------- */

function Month({ first, items, today, latest, onOpen, onDay }: { first: Day; items: Item[]; today: Day; latest: string | null; onOpen: (e: Item) => void; onDay: (d: Day) => void }) {
  const nav = useNav()
  const edits = useEdits()
  const now = zoned(Date.now()).time
  const days = monthDays(first, startOfWeek(first))
  const rows = days[35].inside ? 6 : days[28].inside ? 5 : 4
  return (
    <div className="card flex min-h-0 flex-1 flex-col overflow-y-auto" role="region" aria-label={monthName(first)}>
      <div className="grid grid-cols-7 border-b border-line text-center text-[12px] leading-7 text-mute">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid min-h-[560px] flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {days.slice(0, rows * 7).map(({ day: d, inside }, i) => {
          const list = items.filter((e) => e.day === d), max = list.length > 3 ? 2 : 3
          return (
            <div key={d} data-day={d} onClick={(e) => { if (e.target === e.currentTarget) nav.push({ name: 'newEvent', day: d }) }}
              className={`min-w-0 space-y-0.5 overflow-hidden border-line p-1 ${i % 7 ? 'border-l' : ''} ${i > 6 ? 'border-t' : ''} ${inside ? '' : 'bg-bg/60'}`}>
              <button onClick={() => onDay(d)} aria-label={`${longDate(d)}, ${list.length} scheduled`} className={`grid h-6 min-w-6 place-items-center rounded-full px-1 text-[13px] font-bold ${d === today ? 'bg-hot text-black' : inside ? 'hover:bg-line' : 'text-mute hover:bg-line'}`}>{+d.slice(8)}</button>
              {list.slice(0, max).map((e) => <Chip key={e.id} e={e} over={isOver(e, today, now)} latest={seriesOf(e.id) === latest} onOpen={() => onOpen(e)} onDrop={(to) => edits.move(e, to)} />)}
              {list.length > max && <button onClick={() => onDay(d)} className="h-5 px-1.5 text-[12px] font-semibold text-hot-text">{list.length - max} more</button>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** A month to jump around in. */
function Mini({ shown, from, to, today, busy, onPick }: { shown: Day; from: Day; to: Day; today: Day; busy: (from: Day, to: Day) => Set<Day>; onPick: (d: Day) => void }) {
  const [first, setFirst] = useState(firstOf(shown))
  useEffect(() => setFirst(firstOf(shown)), [shown])
  const days = monthDays(first, startOfWeek(first))
  const marked = busy(days[0].day, days[41].day)
  return (
    <section aria-label="Jump to a day" className="card p-3">
      <div className="flex items-center justify-between pl-1.5">
        <h3 className="font-bold">{monthName(first)}</h3>
        <span className="flex"><button className="press grid size-8 place-items-center text-soft" aria-label="Previous month" onClick={() => setFirst(shiftMonth(first, -1))}><ChevronLeft size={18} /></button><button className="press grid size-8 place-items-center text-soft" aria-label="Next month" onClick={() => setFirst(shiftMonth(first, 1))}><ChevronRight size={18} /></button></span>
      </div>
      <div className="mt-1 grid grid-cols-7 text-center text-[11px] leading-5 text-mute">{WEEKDAYS.map((d) => <span key={d}>{d[0]}</span>)}</div>
      <div className="grid grid-cols-7">
        {days.map(({ day: d, inside }) => (
          <button key={d} onClick={() => onPick(d)} aria-label={longDate(d)} className={`relative grid h-8 place-items-center text-[13px] hover:bg-line ${d >= from && d <= to ? 'bg-line' : ''} ${d === from ? 'rounded-l-full' : ''} ${d === to ? 'rounded-r-full' : ''} ${d === today ? 'font-bold text-hot-text' : inside ? '' : 'text-mute'}`}>
            {+d.slice(8)}{marked.has(d) && <i className="absolute bottom-0.5 size-1 rounded-full bg-hot" />}
          </button>
        ))}
      </div>
    </section>
  )
}

export const Calendar = memo(function Calendar({ entries, today, latest, onOpen }: ViewProps) {
  const [mode, setMode] = useState<'Day' | 'Week' | 'Month'>('Week')
  const [day, setDay] = useState(today)
  const all = entries.filter((e): e is Item => e.kind === 'event' || e.kind === 'task')
  const start = mode === 'Day' ? day : mode === 'Week' ? startOfWeek(day) : startOfWeek(firstOf(day))
  const end = mode === 'Day' ? day : addDays(start, mode === 'Week' ? 6 : 41)
  const items = scheduled(all, start, end, today).sort(byTime)
  const next = upcoming(all, today, today).sort(byTime).slice(0, 8)
  const shift = (n: number) => setDay(mode === 'Month' ? shiftMonth(day, n) : addDays(day, mode === 'Week' ? n * 7 : n))
  const title = mode === 'Day' ? `${relDay(day, today)}${relDay(day, today) === longDate(day) ? '' : `, ${longDate(day)}`}` : mode === 'Month' ? monthName(day) : `${shortDate(start)} to ${shortDate(end)} ${end.slice(0, 4)}`
  const unit = mode.toLowerCase()
  const openDay = (d: Day) => { setDay(d); setMode('Day') }
  const common = { items, today, latest, onOpen, onDay: openDay }
  const days: ReactNode = mode === 'Month' ? <Month first={firstOf(day)} {...common} />
    : <Week key={mode} {...common} days={mode === 'Day' ? [day] : Array.from({ length: 7 }, (_, i) => addDays(start, i))} onDay={mode === 'Day' ? () => { setMode('Week') } : openDay} />
  return (
    <div className="-mb-4 flex h-[calc(100%+16px)] min-h-[440px] gap-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 pb-3">
          <h2 className="min-w-0 flex-1 truncate text-[20px] font-bold tracking-tight">{title}</h2>
          <button onClick={() => setDay(today)} disabled={today >= start && today <= end && (mode !== 'Month' || firstOf(today) === firstOf(day))} className="press h-11 rounded-[14px] px-3 font-semibold text-hot-text disabled:text-mute">Today</button>
          <button className={iconButton} aria-label={`Previous ${unit}`} onClick={() => shift(-1)}><ChevronLeft size={20} /></button>
          <button className={iconButton} aria-label={`Next ${unit}`} onClick={() => shift(1)}><ChevronRight size={20} /></button>
          <Segmented label="Range" value={mode} options={['Day', 'Week', 'Month'] as const} onChange={setMode} />
        </div>
        {days}
      </div>
      <aside aria-label="Coming up" className="w-[272px] shrink-0 overflow-y-auto [scrollbar-width:none] max-[1240px]:hidden">
        <Mini shown={day} from={start} to={mode === 'Month' ? start : end} today={today} onPick={(d) => { setDay(d); if (mode === 'Month') setMode('Week') }} busy={(a, b) => new Set(scheduled(all, a, b, today).map((e) => e.day))} />
        <h3 className="px-1 pb-2 pt-5 text-[17px] font-bold">Coming up</h3>
        {next.map((e) => (
          <button key={e.id} onClick={() => onOpen(e)} className="press-row card mb-2 flex min-h-[56px] w-full items-center gap-3 px-3 text-left">
            <span className={`h-8 w-1 shrink-0 rounded-full ${e.kind === 'task' ? 'bg-peach' : 'bg-hot'}`} />
            <span className="min-w-0"><span className="block truncate font-semibold">{e.title}</span><span className="block truncate text-[13px] leading-4 text-mute">{relDay(e.day, today)}{e.time && ` at ${e.time}`}</span></span>
          </button>
        ))}
        {!next.length && <Empty>Nothing planned. Click an empty spot in the week, or type “meeting tomorrow at 14:00”.</Empty>}
      </aside>
    </div>
  )
})
