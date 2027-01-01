import { useState } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Plus, Repeat } from 'lucide-react'
import { tick } from '../lib/haptics'
import { EVERY_DAY, inWeek, meant, oftenLabel, runs, ticks, type Habit } from '../lib/habits'
import { tickHabit } from '../lib/series'
import { setDeskWidgets, setHabits, setWidgets, uid, useStore } from '../lib/store'
import { addDays, longDate, MONTHS, startOfWeek, weekday, WEEKDAYS, type Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { Button, Chips, Danger, field, same, Screen, Stepper, Title, toggle, useDay, useNav } from '../training/ui'
import { Card, Empty, iconButton } from '../ui/kit'
import { insert } from '../widgets/model'

const Box = ({ on }: { on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden>
    <circle cx="13" cy="13" r="12" fill={on ? '#ff5500' : 'none'} stroke={on ? '#ff5500' : '#7c7c82'} strokeWidth="2" />
    {on && <path d="M7.5 13.5 11.5 17.5 18.5 9" pathLength="1" className="draw" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
)

/** Ticked days of the last twelve weeks, a column each. */
export function Weeks({ on, today, label }: { on: (d: Day) => boolean; today: Day; label: string }) {
  const first = addDays(startOfWeek(today), -77)
  return (
    <svg viewBox="0 0 144 84" className="mt-2 block w-full" role="img" aria-label={`${label}, last 12 weeks`}>
      {Array.from({ length: 84 }, (_, i) => {
        const d = addDays(first, i)
        if (d > today) return null
        return <rect key={d} x={Math.floor(i / 7) * 12 + 1} y={(i % 7) * 12 + 1} width="10" height="10" rx="3"
          fill={on(d) ? '#ff5500' : '#2f2f32'} stroke={d === today ? '#fff' : 'none'} strokeWidth="1.5" />
      })}
    </svg>
  )
}

function status(h: Habit, entries: Entry[], today: Day) {
  const set = ticks(entries, h.id)
  const r = runs(h, set, today)
  const streak = r.current ? `${r.current} ${r.unit(r.current)} in a row` : ''
  const week = h.perWeek ? `${inWeek(set, today)} of ${h.perWeek} this week` : ''
  return [week, streak].filter(Boolean).join(', ') || oftenLabel(h)
}

/** The Today widget: what is meant for today, ready to tick. */
export function HabitList({ entries, today }: { entries: Entry[]; today: Day }) {
  const { habits } = useStore()
  const nav = useNav()
  const list = habits.filter((h) => meant(h, today) || ticks(entries, h.id).has(today))
  const done = list.filter((h) => ticks(entries, h.id).has(today)).length
  const add = <button aria-label="New habit" onClick={() => { tick(); nav.push({ name: 'editHabit' }) }} className="press -my-3 -mr-2 grid size-11 place-items-center text-hot-text"><Plus size={20} strokeWidth={2.5} /></button>
  if (!habits.length) return (
    <button onClick={() => { tick(); nav.push({ name: 'editHabit' }) }} className="press card flex min-h-[72px] w-full items-center gap-3 p-4 text-left">
      <Plus size={24} strokeWidth={2.5} className="shrink-0 text-hot-text" /><span><b className="block text-[17px]">Add your first habit</b><span className="text-[14px] text-mute">Something small you want to do often</span></span>
    </button>
  )
  return (
    <Card title="Habits" Icon={Repeat} aside={<span className="flex items-center gap-1">{list.length > 0 && `${done} of ${list.length} today`}{add}</span>}>
      <ul className="mt-2">
        {list.map((h) => {
          const on = ticks(entries, h.id).has(today)
          return (
            <li key={h.id} className="-mx-3 flex min-h-[52px] items-stretch border-t border-line first:border-0">
              <button role="checkbox" aria-checked={on} aria-label={h.name} onClick={() => { tick(12); tickHabit(h, today) }} className="press grid w-[52px] shrink-0 place-items-center"><Box on={on} /></button>
              <button onClick={() => { tick(); nav.push({ name: 'habit', id: h.id }) }} className="press-row min-w-0 flex-1 py-2 pr-3 text-left">
                <span className={`block font-semibold leading-5 ${on ? 'text-mute' : ''}`}>{h.name}</span>
                <span className="block text-[13px] leading-[17px] text-mute">{status(h, entries, today)}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {!list.length && <p className="pb-1 pt-1 text-[14px] text-mute">None for today. They’re all in Matrix.</p>}
    </Card>
  )
}

/** All of them, on the Matrix page. */
export function HabitCards({ entries, today }: { entries: Entry[]; today: Day }) {
  const { habits } = useStore()
  const nav = useNav()
  return (
    <section className="mt-6">
      <header className="mb-2.5 flex items-center justify-between">
        <h2 className="text-[20px] font-bold leading-6 tracking-tight">Your habits</h2>
        <button onClick={() => { tick(); nav.push({ name: 'editHabit' }) }} className="press flex min-h-11 items-center gap-1 px-1 font-semibold text-hot-text"><Plus size={18} strokeWidth={2.5} /> New</button>
      </header>
      {habits.length ? (
        <div className="grid grid-cols-2 gap-2.5">
          {habits.map((h) => {
            const set = ticks(entries, h.id)
            return (
              <button key={h.id} className="press min-w-0 text-left" onClick={() => { tick(); nav.push({ name: 'habit', id: h.id }) }}>
                <Card title={h.name}>
                  <p className="mt-0.5 truncate text-[12px] leading-4 text-mute">{status(h, entries, today)}</p>
                  <Weeks label={h.name} today={today} on={(d) => set.has(d)} />
                </Card>
              </button>
            )
          })}
        </div>
      ) : <Empty>None yet. Add something small you want to do often, like reading 10 minutes.</Empty>}
    </section>
  )
}

export function HabitPage({ id }: { id: string }) {
  const { habits } = useStore()
  const { entries, today } = useDay()
  const nav = useNav()
  const [back, setBack] = useState(0)
  const h = habits.find((x) => x.id === id)
  if (!h) return <Screen title="Habit"><Empty>This habit was deleted.</Empty></Screen>
  const set = ticks(entries, h.id)
  const r = runs(h, set, today)
  const month = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - back, 1)).toISOString().slice(0, 10)
  const size = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate()
  const on = set.has(today)
  return (
    <Screen title={h.name} aside={<button aria-label="Edit habit" onClick={() => { tick(); nav.push({ name: 'editHabit', id }) }} className="press card grid size-11 place-items-center"><Pencil size={18} /></button>}
      footer={<Button kind={on ? 'plain' : 'main'} className="w-full" onClick={() => tickHabit(h, today)}>{on ? 'Done today. Tap to undo' : 'Done today'}</Button>}>
      <p className="pb-3 text-[14px] text-mute">{oftenLabel(h)}{h.perWeek ? `, ${inWeek(set, today)} so far this week` : ''}</p>
      <dl className="grid grid-cols-3 gap-2.5">
        {([['Streak', r.current, r.unit(r.current)], ['Best streak', r.best, r.unit(r.best)], ['In all', r.total, r.total === 1 ? 'day' : 'days']] as const).map(([label, v, unit], i) => (
          <div key={label} className={`rounded-[16px] p-3 ${i ? 'card' : 'border border-hot bg-hot text-black'}`}>
            <dt className="text-[13px] font-semibold leading-4">{label}</dt>
            <dd className={`mt-1 text-[13px] ${i ? 'text-mute' : ''}`}><span className={`display text-[40px] leading-10 ${i ? 'text-fg' : ''}`}>{v}</span> {unit}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex items-center gap-1.5">
        <h3 className="flex-1 text-[17px] font-bold">{MONTHS[+month.slice(5, 7) - 1]} {month.slice(0, 4)}</h3>
        <button className={iconButton} aria-label="Previous month" onClick={() => { tick(); setBack(back + 1) }}><ChevronLeft size={20} /></button>
        <button className={iconButton} aria-label="Next month" disabled={!back} onClick={() => { tick(); setBack(back - 1) }}><ChevronRight size={20} /></button>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center">
        {WEEKDAYS.map((d) => <span key={d} className="pb-1 text-[12px] text-mute">{d}</span>)}
        {Array.from({ length: size }, (_, i) => {
          const d = addDays(month, i)
          const hit = set.has(d)
          return (
            <button key={d} role="checkbox" aria-checked={hit} aria-label={longDate(d)} disabled={d > today} style={i ? undefined : { gridColumnStart: weekday(d) + 1 }}
              onClick={() => { tick(12); tickHabit(h, d) }} className="press grid h-11 place-items-center disabled:opacity-30">
              <span className={`grid size-9 place-items-center rounded-full text-[15px] font-semibold ${hit ? 'bg-hot text-black' : d === today ? 'border-2 border-hot' : meant(h, d) ? 'bg-card' : 'text-mute'}`}>{i + 1}</span>
            </button>
          )
        })}
      </div>
      <p className="pt-2 text-[13px] text-mute">Forgot to tick one? Tap the day.</p>
    </Screen>
  )
}

const IDEAS = ['Read 10 minutes', 'Take creatine', 'Stretch', 'Walk outside', 'Meditate', 'Make the bed', 'No sugar', 'Journal']
const OFTEN = ['Every day', 'Certain days', 'Times a week'] as const
export function EditHabit({ id }: { id?: string }) {
  const { habits, widgets, deskWidgets } = useStore()
  const nav = useNav()
  const old = habits.find((h) => h.id === id)
  const [name, setName] = useState(old?.name ?? '')
  const [often, setOften] = useState<(typeof OFTEN)[number]>(old?.perWeek ? 'Times a week' : old && old.days.length < 7 ? 'Certain days' : 'Every day')
  const [days, setDays] = useState(old && old.days.length < 7 ? old.days : [0, 2, 4])
  const [times, setTimes] = useState(old?.perWeek ?? 3)
  const ok = name.trim() && (often !== 'Certain days' || days.length > 0)
  const save = () => {
    const h: Habit = { id: old?.id ?? uid(), name: name.trim(), days: often === 'Certain days' ? [...days].sort() : EVERY_DAY, ...(often === 'Times a week' && { perWeek: times }) }
    setHabits(old ? habits.map((x) => (x.id === h.id ? h : x)) : [...habits, h])
    // The first one needs a place to be ticked.
    if (!habits.length && !widgets.some((w) => w.type === 'habits')) setWidgets(insert(widgets, { id: uid(), type: 'habits', size: 'wide' }))
    if (!habits.length && deskWidgets && !deskWidgets.some((w) => w.type === 'habits')) setDeskWidgets(insert(deskWidgets, { id: uid(), type: 'habits', size: 'wide' }))
    nav.pop()
  }
  const at = habits.findIndex((h) => h.id === id)
  const shift = (n: number) => setHabits(habits.toSpliced(at, 1).toSpliced(at + n, 0, habits[at]))
  const side = 'press min-h-12 flex-1 rounded-[14px] bg-line font-semibold disabled:opacity-35'
  return (
    <Screen title={old ? 'Edit habit' : 'New habit'} footer={<Button className="w-full" disabled={!ok} onClick={save}>{old ? 'Save' : 'Add habit'}</Button>}>
      <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="What do you want to do?" maxLength={40} aria-label="Name" enterKeyHint="done" autoComplete="off"
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      {!old && <div className="pt-2"><Chips name="Ideas" options={same(IDEAS.filter((i) => !habits.some((h) => h.name === i)))} value={[name]} onChange={setName} /></div>}
      <Title>How often</Title>
      <Chips name="How often" options={same(OFTEN)} value={[often]} onChange={setOften} />
      {often === 'Certain days' && <div className="mt-2"><DayPicker days={days} onChange={(d) => setDays(toggle(days, d))} /></div>}
      {often === 'Times a week' && <div className="card mt-2 p-3"><Stepper label="Times a week" value={times} min={1} max={7} onChange={(v) => setTimes(Math.round(v))} /></div>}
      {old && habits.length > 1 && <><Title aside={`${at + 1} of ${habits.length}`}>Place in the list</Title><div className="flex gap-2">
        <button className={side} disabled={!at} onClick={() => { tick(); shift(-1) }}>Earlier</button>
        <button className={side} disabled={at === habits.length - 1} onClick={() => { tick(); shift(1) }}>Later</button>
      </div></>}
      {old && <><Danger solid className="mt-8 w-full" sure="Tap again to delete" onClick={() => { setHabits(habits.filter((h) => h.id !== id)); nav.pop() }}>Delete habit</Danger>
        <p className="pt-2 text-[13px] text-mute">The days you ticked still count as logged days.</p></>}
    </Screen>
  )
}

export function DayPicker({ days, onChange }: { days: readonly number[]; onChange: (d: number) => void }) {
  return (
    <div role="group" aria-label="Days" className="flex gap-1">
      {WEEKDAYS.map((d, i) => (
        <button key={d} type="button" aria-pressed={days.includes(i)} aria-label={d} onClick={() => { tick(); onChange(i) }}
          className={`press h-11 min-w-0 flex-1 rounded-[12px] text-[13px] font-semibold ${days.includes(i) ? 'bg-hot text-black' : 'bg-line text-soft'}`}>{d}</button>
      ))}
    </div>
  )
}
