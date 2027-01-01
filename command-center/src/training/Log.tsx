import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { Empty } from '../ui/kit'
import { tick } from '../lib/haptics'
import { addDays, isDay, MONTHS, relDay, WEEKDAYS, weekday, type Day } from '../lib/time'
import { amountOf, history, lastTime, rowsOf } from './stats'
import { putSession, removeSession, uid } from './store'
import { isLoaded, MUSCLE_IDS, MUSCLES, type Exercise, type SetLog } from './types'
import { Button, Chip, Chips, Danger, field, Row, Screen, Stepper, Title, useDay, useNav, useTraining } from './ui'
import { targetFor } from './workouts'

function DayPick({ day, setDay, today }: { day: Day; setDay: (d: Day) => void; today: Day }) {
  return (
    <div className="flex items-center gap-2">
      {[today, addDays(today, -1)].map((d) => <Chip key={d} on={d === day} onClick={() => setDay(d)}>{relDay(d, today)}</Chip>)}
      <input type="date" aria-label="Date" value={day} max={today} onChange={(e) => { if (isDay(e.target.value) && e.target.value <= today) setDay(e.target.value) }}
        className="h-11 min-w-0 flex-1 rounded-full border border-line bg-card px-3 text-[16px] [color-scheme:dark]" />
    </div>
  )
}

type Line = { ex: string; sets: number; amount: number; weight: number }
export function Quick({ exercise }: { exercise?: string }) {
  const { t, find } = useTraining()
  const { today } = useDay()
  const nav = useNav()
  const line = (e: Exercise): Line => {
    const last = lastTime(t, e.id)
    return { ex: e.id, sets: last.length || 3, amount: (last[0] && amountOf(e, last[0].set)) || targetFor(e, t.profile.tier), weight: last[0]?.set.weight ?? 0 }
  }
  const [lines, setLines] = useState<Line[]>(() => { const e = exercise && find(exercise); return e ? [line(e)] : [] })
  const [day, setDay] = useState(today)
  const [minutes, setMinutes] = useState(0)
  const flip = (id: string) => setLines((l) => (l.some((x) => x.ex === id) ? l.filter((x) => x.ex !== id) : [...l, line(find(id)!)]))
  const patch = (k: number, p: Partial<Line>) => setLines((l) => l.map((x, n) => (n === k ? { ...x, ...p } : x)))
  const recent = [...new Map(rowsOf(t).toReversed().map((r) => [r.ex.id, r.ex])).values()].filter((e) => !e.hidden).slice(0, 8)
  const chosen = lines.map((l) => l.ex)

  const save = () => {
    const now = Date.now(), id = uid()
    const names = lines.map((l) => { const e = find(l.ex)!; return e.hidden ? MUSCLES[e.primary[0]] : e.name }).map((n, i) => (i ? n.toLowerCase() : n))
    const title = names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(' and ')
    const sets: SetLog[] = lines.flatMap((l, item) => Array.from({ length: l.sets }, (_, k) => ({
      id: uid(), session: id, exercise: l.ex, item, at: now + item * 100 + k, [find(l.ex)!.unit]: l.amount, ...(l.weight > 0 && { weight: l.weight }),
    })))
    putSession({ id, day, title, started: now, finished: now, items: lines.map((l) => ({ ex: l.ex, sets: l.sets, target: l.amount, rest: 0 })), at: 0, ms: minutes * 60_000, seen: now, quick: true }, sets)
    nav.home()
  }
  return (
    <Screen title="Quick log" footer={<Button className="w-full !min-h-14" disabled={!lines.length} onClick={save}>{lines.length ? `Save ${lines.reduce((a, l) => a + l.sets, 0)} sets` : 'Tap what you trained'}</Button>}>
      <Title>Body parts</Title>
      <Chips name="Body parts" options={MUSCLE_IDS.map((m) => [`any-${m}`, MUSCLES[m]] as const)} value={chosen} onChange={flip} />
      <Title>Exercises</Title>
      <div className="flex flex-wrap gap-x-2">
        {recent.map((e) => <Chip key={e.id} on={chosen.includes(e.id)} onClick={() => flip(e.id)}>{e.name}</Chip>)}
        <Chip on={false} onClick={() => nav.push({ name: 'library', title: 'Add exercise', pick: (id) => setLines((l) => (l.some((x) => x.ex === id) ? l : [...l, line(find(id)!)])) })}>{recent.length ? 'More…' : 'Choose exercises…'}</Chip>
      </div>
      {lines.length > 0 && <Title>Sets and reps</Title>}
      {lines.map((l, k) => {
        const e = find(l.ex)!
        return (
          <div key={l.ex} className="card mb-2 p-3">
            <div className="flex items-center justify-between"><p className="font-semibold">{e.name}</p>
              <button aria-label={`Remove ${e.name}`} onClick={() => { tick(); flip(l.ex) }} className="press -mr-2 -mt-2 grid size-11 place-items-center text-mute"><X size={18} /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <Stepper label="Sets" value={l.sets} min={1} max={20} onChange={(v) => patch(k, { sets: Math.round(v) })} />
              <Stepper label={e.unit === 'seconds' ? 'Seconds' : 'Reps'} value={l.amount} min={1} max={3600} step={e.unit === 'seconds' ? 5 : 1} onChange={(v) => patch(k, { amount: Math.round(v) })} />
            </div>
            {(isLoaded(e) || l.weight > 0) && <div className="mt-2"><Stepper label="Weight" unit="kg" value={l.weight} max={500} step={2.5} onChange={(v) => patch(k, { weight: v })} /></div>}
          </div>
        )
      })}
      <Title>When</Title>
      <DayPick day={day} setDay={setDay} today={today} />
      <div className="card mt-2 p-3"><Stepper label="Minutes" unit="minutes, if you know" value={minutes} max={300} step={5} onChange={(v) => setMinutes(Math.round(v))} /></div>
    </Screen>
  )
}

export function History() {
  const { t } = useTraining()
  const { today } = useDay()
  const nav = useNav()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState<Day | null>(null)
  const all = history(t)
  const on = new Map<Day, number>()
  for (const s of all) on.set(s.day, (on.get(s.day) ?? 0) + 1)
  const first = `${month}-01`
  const lead = weekday(first)
  const days = Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter((d) => d.startsWith(month))
  const list = all.filter((s) => (day ? s.day === day : s.day.startsWith(month)))
  const turn = (by: number) => { tick(); setDay(null); setMonth(addDays(by < 0 ? first : days.at(-1)!, by).slice(0, 7)) }
  const sets = new Map<string, number>()
  for (const x of t.sets) sets.set(x.session, (sets.get(x.session) ?? 0) + 1)
  const arrow = 'press grid size-11 place-items-center disabled:opacity-35'
  return (
    <Screen title="History">
      <div className="card p-2">
        <div className="flex items-center justify-between">
          <button aria-label="Earlier month" className={arrow} onClick={() => turn(-1)}><ChevronLeft size={22} /></button>
          <h3 className="text-[17px] font-bold">{MONTHS[+month.slice(5) - 1]} {month.slice(0, 4)}</h3>
          <button aria-label="Later month" className={arrow} disabled={month >= today.slice(0, 7)} onClick={() => turn(1)}><ChevronRight size={22} /></button>
        </div>
        <div className="grid grid-cols-7 text-center">
          {WEEKDAYS.map((w) => <span key={w} className="py-1 text-[12px] text-mute">{w}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={i} />)}
          {days.map((d) => {
            const n = on.get(d) ?? 0
            return (
              <button key={d} disabled={d > today} aria-pressed={d === day} aria-label={`${relDay(d, today)}, ${n} ${n === 1 ? 'workout' : 'workouts'}`}
                onClick={() => { tick(); setDay(d === day ? null : d) }} className="press grid h-11 place-items-center disabled:opacity-35">
                <span className={`grid size-9 place-items-center rounded-full text-[15px] ${n ? 'bg-hot font-bold text-black' : d === today ? 'border border-mute' : ''} ${d === day ? 'outline-2 outline-offset-1 outline-white' : ''}`}>{+d.slice(8)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <Title aside={`${list.length} ${list.length === 1 ? 'workout' : 'workouts'}`}>{day ? relDay(day, today) : 'This month'}</Title>
      {list.map((s) => (
        <Row key={s.id} title={s.title} detail={[relDay(s.day, today), `${sets.get(s.id) ?? 0} sets`, s.ms >= 30_000 && `${Math.round(s.ms / 60000)} min`].filter(Boolean).join(', ')} onClick={() => nav.push({ name: 'session', id: s.id })} />
      ))}
      {!list.length && <Empty>{all.length ? 'No workouts here.' : 'No workouts yet. Finish one or use Quick log, and it shows up here.'}</Empty>}
    </Screen>
  )
}

/** Change or delete a past workout. Nothing is saved until Save. */
export function SessionPage({ id }: { id: string }) {
  const { t, find } = useTraining()
  const { today } = useDay()
  const nav = useNav()
  const s = t.sessions.find((x) => x.id === id)
  const [title, setTitle] = useState(s?.title ?? '')
  const [day, setDay] = useState(s?.day ?? today)
  const [minutes, setMinutes] = useState(Math.round((s?.ms ?? 0) / 60000))
  const [sets, setSets] = useState(() => t.sets.filter((x) => x.session === id).sort((a, b) => a.item - b.item || a.at - b.at))
  if (!s) return <Screen title="Workout"><Empty>This workout was deleted.</Empty></Screen>
  const patch = (x: SetLog, p: Partial<SetLog>) => setSets((l) => l.map((y) => (y.id === x.id ? { ...y, ...p } : y)))
  const groups = [...new Set(sets.map((x) => x.item))].map((item) => sets.filter((x) => x.item === item))
  const num = 'h-11 w-full min-w-0 rounded-[12px] border border-line bg-bg text-center text-[17px] font-semibold outline-none focus:border-hot'
  const input = (x: SetLog, key: 'reps' | 'seconds' | 'weight', label: string) => (
    <label className="flex min-w-0 flex-1 items-center gap-1.5">
      <input key={x[key]} defaultValue={x[key] ?? ''} placeholder="0" inputMode="decimal" enterKeyHint="done" aria-label={label} className={num}
        onBlur={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); patch(x, { [key]: Number.isFinite(v) && v >= 0 ? Math.min(key === 'weight' ? 1000 : 9999, key === 'weight' ? v : Math.round(v)) || undefined : x[key] }) }} />
      <span className="text-[13px] text-mute">{label}</span>
    </label>
  )
  const addExercise = (ex: string) => {
    const e = find(ex)!
    setSets((l) => [...l, { id: uid(), session: id, exercise: ex, item: Math.max(-1, ...l.map((x) => x.item), s.items.length - 1) + 1, at: Date.now(), [e.unit]: targetFor(e, t.profile.tier) }])
  }
  const save = () => {
    const order = [...new Set(sets.map((x) => x.item))]
    const next = sets.map((x) => ({ ...x, item: order.indexOf(x.item) }))
    const items = order.map((old, k) => {
      const mine = next.filter((x) => x.item === k)
      return { ...(s.items[old] ?? { target: (mine[0].reps ?? mine[0].seconds) || 1, rest: 0 }), ex: mine[0].exercise, sets: Math.min(20, mine.length) }
    })
    putSession({ ...s, title: title.trim() || s.title, day, ms: minutes === Math.round(s.ms / 60000) ? s.ms : minutes * 60_000, items }, next)
    nav.pop()
  }
  return (
    <Screen title="Edit workout" footer={<div className="flex gap-2">
      <Danger solid className="flex-1" sure="Tap again to delete" onClick={() => { removeSession(id); nav.pop() }}>Delete</Danger>
      <Button className="flex-1" disabled={!sets.length} onClick={save}>Save</Button>
    </div>}>
      <input aria-label="Name" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} autoComplete="off" className={field} />
      <div className="mt-1.5"><DayPick day={day} setDay={setDay} today={today} /></div>
      <div className="card my-3 p-3"><Stepper label="Minutes" unit="minutes" value={minutes} max={600} step={5} onChange={(v) => setMinutes(Math.round(v))} /></div>
      {groups.map((g) => {
        const e = find(g[0].exercise)
        if (!e) return null
        return (
          <div key={g[0].item} className="card mb-2 p-3">
            <p className="pb-2 font-semibold">{e.name}</p>
            {g.map((x, k) => (
              <div key={x.id} className="mb-2 flex items-center gap-2">
                <span className="w-4 text-[13px] text-mute">{k + 1}</span>
                {input(x, e.unit, e.unit === 'seconds' ? 's' : 'reps')}{input(x, 'weight', 'kg')}
                <button aria-label={`Remove set ${k + 1} of ${e.name}`} onClick={() => { tick(); setSets((l) => l.filter((y) => y.id !== x.id)) }} className="press grid size-11 shrink-0 place-items-center text-mute"><X size={18} /></button>
              </div>
            ))}
            <button onClick={() => { tick(); setSets((l) => [...l, { ...g.at(-1)!, id: uid(), at: g.at(-1)!.at + 1 }]) }} className="press flex h-11 w-full items-center justify-center gap-1.5 rounded-[12px] bg-line text-[14px] font-semibold"><Plus size={16} /> Add set</button>
          </div>
        )
      })}
      {!sets.length && <Empty>No sets left. Add one, or delete the workout.</Empty>}
      <Button kind="plain" className="mt-1 w-full" onClick={() => nav.push({ name: 'library', title: 'Add exercise', pick: addExercise })}><Plus size={18} /> Add exercise</Button>
    </Screen>
  )
}
