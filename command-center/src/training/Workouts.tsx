import { useState } from 'react'
import { ArrowDown, ArrowUp, Play, Plus, Repeat2, Trash2 } from 'lucide-react'
import { Empty, Segmented } from '../ui/kit'
import { tick } from '../lib/haptics'
import { setTargets } from '../lib/store'
import { allowed } from './plan'
import { progress } from './stats'
import { activeSession, putSession, removeSession, removeWorkout, saveWorkout, setProfile, startSession, uid } from './store'
import { EQUIPMENT, FOCUS, isLoaded, TIERS, type Exercise, type Focus, type Item, type Tier, type Workout } from './types'
import { aboutWorkout, Button, Chips, Danger, field, goalLabel, pairs, Row, same, Screen, Stepper, Title, toggle, useNav, useTraining, workoutMuscles } from './ui'
import { minutesOf, READY, targetFor } from './workouts'

/** Starts a workout with targets from past results, then opens the player. */
export function useStart() {
  const { t, find } = useTraining()
  const nav = useNav()
  return (w: Workout, plan = false) => {
    const now = activeSession(t)
    if (now) {
      // Nothing logged means nothing to keep.
      if (t.sets.some((s) => s.session === now.id)) putSession({ ...now, finished: Math.max(now.started + 1, now.seen) })
      else removeSession(now.id)
    }
    const routine = plan ? t.routines.find((x) => x.active) : undefined
    // A plan moves on to harder versions, within the answers it was made from.
    const ok = routine && allowed(routine.prefs)
    const items = w.items.flatMap((i): Item[] => {
      const e = find(i.ex)
      if (!e) return []
      const logged = t.sets.some((s) => s.exercise === e.id)
      // Workouts the user wrote keep their numbers.
      if (w.custom) return [i]
      if (!logged) return [i]
      const n = progress(t, e, w.tier, find, ok && ((x) => ok(x) && !w.items.some((y) => y.ex === x.id)))
      return [{ ...i, ex: n.ex.id, target: n.target, weight: n.weight ?? (n.ex === e ? i.weight : undefined) }]
    })
    startSession(w.name, items)
    nav.home()
    nav.push({ name: 'player' })
  }
}

export function Setup() {
  const { t, targets } = useTraining()
  const p = t.profile
  return (
    <Screen title="Training setup">
      <Title>Equipment at home</Title>
      <p className="mb-1 text-[14px] text-mute">Leave everything off to train with your body weight only. In gym mode all equipment is available.</p>
      <Chips name="Equipment at home" options={pairs(EQUIPMENT)} value={p.equipment} onChange={(q) => setProfile({ equipment: toggle(p.equipment, q) })} />
      <Title>Level</Title>
      <Chips name="Level" options={same(TIERS)} value={[p.tier]} onChange={(tier) => setProfile({ tier })} />
      <Title>Time per workout</Title>
      <Chips name="Time per workout" options={same(['5', '10', '20', '30', '45'])} value={[String(p.minutes)]} onChange={(m) => setProfile({ minutes: +m })} />
      <Title>Weekly goal</Title>
      <div className="card p-3"><Stepper label="Workouts" unit="workouts a week" value={targets.sessions} min={1} max={14} onChange={(v) => setTargets({ ...targets, sessions: Math.round(v) })} /></div>
      <p className="mt-2 text-[14px] text-mute">This is the same goal as Training in Settings.</p>
    </Screen>
  )
}

const LENGTHS = [5, 10, 20, 30, 45]
export function Workouts() {
  const { t, find } = useTraining()
  const nav = useNav()
  const [place, setPlace] = useState<'Home' | 'Gym' | 'Mine'>(t.profile.place)
  const [focus, setFocus] = useState<Focus[]>([])
  const [tier, setTier] = useState<Tier[]>([])
  const [minutes, setMinutes] = useState<string[]>([])
  const gear = (w: Workout) => w.items.flatMap((i) => find(i.ex)?.equipment ?? [])
  const near = (w: Workout & { minutes?: number }) => String(w.minutes ?? LENGTHS.reduce((a, b) => (Math.abs(b - minutesOf(w.items, find)) < Math.abs(a - minutesOf(w.items, find)) ? b : a)))
  const gym = (w: Workout) => gear(w).some((q) => q !== 'kettlebell')
  const from: Workout[] = place === 'Mine' ? t.workouts : READY.filter((w) => gym(w) === (place === 'Gym'))
  const list = from.filter((w) => (!focus.length || focus.includes(w.focus)) && (!tier.length || tier.includes(w.tier)) && (!minutes.length || minutes.includes(near(w))))
  const one = <T,>(v: T[], f: (x: T[]) => void) => (x: T) => f(v[0] === x ? [] : [x])
  return (
    <Screen title="Workouts" aside={<button aria-label="New workout" className="press card grid size-11 place-items-center"
      onClick={() => nav.push({ name: 'editWorkout', workout: { id: uid(), name: '', focus: 'Full body', tier: t.profile.tier, items: [], custom: true } })}><Plus size={20} /></button>}>
      <div className="flex"><Segmented label="Place" value={place} options={['Home', 'Gym', 'Mine'] as const} onChange={setPlace} /></div>
      <div className="mt-1.5">
        <Chips scroll name="Type" options={same(FOCUS)} value={focus} onChange={one(focus, setFocus)} />
        <Chips scroll name="Length" options={LENGTHS.map((m) => [String(m), `${m} min`] as const)} value={minutes} onChange={one(minutes, setMinutes)} />
        <Chips scroll name="Level" options={same(TIERS)} value={tier} onChange={one(tier, setTier)} />
      </div>
      <p className="py-2 text-[13px] text-mute" role="status">{list.length} {list.length === 1 ? 'workout' : 'workouts'}</p>
      {list.map((w) => (
        <Row key={w.id} title={w.name || 'Untitled'} detail={<>{aboutWorkout(w, find)}<br />{workoutMuscles(w, find)}</>} onClick={() => nav.push({ name: 'workout', workout: w })} />
      ))}
      {!list.length && <Empty>{place === 'Mine' && !t.workouts.length ? 'No workouts of your own yet. Copy a ready one, or start from scratch with the plus.' : 'No workout matches. Remove a filter.'}</Empty>}
    </Screen>
  )
}

export function WorkoutPage({ workout, from }: { workout: Workout; from?: 'plan' }) {
  const { t, find } = useTraining()
  const nav = useNav()
  const start = useStart()
  // The saved version, in case it was just edited.
  const w = t.workouts.find((x) => x.id === workout.id) ?? workout
  const mine = t.workouts.some((x) => x.id === w.id)
  const active = activeSession(t)
  const busy = active && t.sets.some((s) => s.session === active.id)
  return (
    <Screen title={w.name} footer={<>
      {busy && <p className="pb-2 text-center text-[13px] text-mute">“{active.title}” is still open. Starting this saves it to your history as it is.</p>}
      <Button className="w-full !min-h-14 text-[18px]" onClick={() => start(w, from === 'plan')}><Play size={20} fill="currentColor" /> Start</Button>
    </>}>
      <p className="text-soft">{aboutWorkout(w, find)}</p>
      <p className="text-[14px] text-mute">{workoutMuscles(w, find)}</p>
      {w.note && <p className="mt-2 text-soft">{w.note}</p>}
      <Title>{w.items.length} exercises</Title>
      {w.items.map((i, k) => { const e = find(i.ex); return e && <Row key={k} title={e.name} detail={`${goalLabel(e, i)}, rest ${i.rest} s`} onClick={() => nav.push({ name: 'exercise', id: e.id })} /> })}
      {from !== 'plan' && <div className="mt-3 flex gap-2">
        {mine ? <>
          <Button kind="plain" className="flex-1" onClick={() => nav.push({ name: 'editWorkout', workout: w })}>Edit</Button>
          <Danger className="flex-1" sure="Tap again to delete" onClick={() => { removeWorkout(w.id); nav.pop() }}>Delete</Danger>
        </> : <Button kind="plain" className="flex-1" onClick={() => nav.push({ name: 'editWorkout', workout: { ...w, id: uid(), name: `${w.name} (mine)`, custom: true } })}>Copy and edit</Button>}
      </div>}
    </Screen>
  )
}

/** The list of exercises in a workout or plan day, with everything about them editable. */
export function ItemsEditor({ items, onChange }: { items: Item[]; onChange: (f: (items: Item[]) => Item[]) => void }) {
  const { t, find } = useTraining()
  const nav = useNav()
  const [open, setOpen] = useState<number | null>(null)
  const make = (e: Exercise): Item => ({ ex: e.id, sets: 3, target: targetFor(e, t.profile.tier), rest: 45 })
  const patch = (k: number, p: Partial<Item>) => onChange((l) => l.map((x, n) => (n === k ? { ...x, ...p } : x)))
  const move = (k: number, by: number) => { onChange((l) => { const c = [...l]; const [x] = c.splice(k, 1); c.splice(k + by, 0, x); return c }); setOpen(k + by) }
  const tool = 'press grid h-11 flex-1 place-items-center rounded-[12px] bg-line disabled:opacity-35'
  return (
    <>
      {items.map((i, k) => {
        const e = find(i.ex)
        if (!e) return null
        return (
          <div key={`${k}${i.ex}`} className="card mb-2 overflow-hidden">
            <button aria-expanded={open === k} onClick={() => { tick(); setOpen(open === k ? null : k) }} className="press-row flex min-h-[58px] w-full items-center gap-3 px-4 py-2 text-left">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="block text-[13px] text-mute">{goalLabel(e, i)}, rest {i.rest} s</span></span>
              <span className="text-[13px] font-semibold text-hot-text">{open === k ? 'Done' : 'Edit'}</span>
            </button>
            {open === k && <div className="space-y-3 border-t border-line p-3">
              <Stepper label="Sets" value={i.sets} min={1} max={10} onChange={(sets) => patch(k, { sets: Math.round(sets) })} />
              <Stepper label={e.unit === 'seconds' ? 'Seconds' : 'Reps'} value={i.target} min={1} max={e.unit === 'seconds' ? 1800 : 100} step={e.unit === 'seconds' ? 5 : 1} onChange={(v) => patch(k, { target: Math.round(v) })} />
              {isLoaded(e) && <Stepper label="Weight" unit="kg" value={i.weight ?? 0} max={500} step={2.5} onChange={(w) => patch(k, { weight: w || undefined })} />}
              <Stepper label="Rest" unit="seconds rest" value={i.rest} max={600} step={15} onChange={(rest) => patch(k, { rest: Math.round(rest) })} />
              <div className="flex gap-2">
                <button className={tool} disabled={!k} aria-label={`Move ${e.name} up`} onClick={() => move(k, -1)}><ArrowUp size={19} /></button>
                <button className={tool} disabled={k === items.length - 1} aria-label={`Move ${e.name} down`} onClick={() => move(k, 1)}><ArrowDown size={19} /></button>
                <button className={tool} aria-label={`Swap ${e.name}`} onClick={() => nav.push({ name: 'library', title: 'Swap exercise', near: e.id, pick: (id) => onChange((l) => l.map((x, n) => (n === k ? { ...make(find(id)!), sets: x.sets, rest: x.rest } : x))) })}><Repeat2 size={19} /></button>
                <button className={`${tool} text-[#ff8a80]`} aria-label={`Remove ${e.name}`} onClick={() => { onChange((l) => l.filter((_, n) => n !== k)); setOpen(null) }}><Trash2 size={18} /></button>
              </div>
            </div>}
          </div>
        )
      })}
      {!items.length && <Empty>No exercises yet.</Empty>}
      <Button kind="plain" className="mt-2 w-full" onClick={() => nav.push({ name: 'library', title: 'Add exercise', pick: (id) => onChange((l) => [...l, make(find(id)!)]) })}><Plus size={18} /> Add exercise</Button>
    </>
  )
}

export function EditWorkout({ workout }: { workout: Workout }) {
  const { find } = useTraining()
  const nav = useNav()
  const [w, setW] = useState(workout)
  const ok = !!w.name.trim() && w.items.length > 0
  return (
    <Screen title="Edit workout" footer={<Button className="w-full" disabled={!ok} onClick={() => {
      const x = { ...w, name: w.name.trim(), custom: true }
      saveWorkout(x)
      nav.home(); nav.push({ name: 'workouts' }); nav.push({ name: 'workout', workout: x })
    }}>{ok ? 'Save workout' : 'Add a name and an exercise'}</Button>}>
      <input aria-label="Name" value={w.name} maxLength={50} onChange={(e) => setW({ ...w, name: e.target.value })} placeholder="Name" autoComplete="off" className={field} />
      <div className="mt-2">
        <Chips scroll name="Type" options={same(FOCUS)} value={[w.focus]} onChange={(focus) => setW({ ...w, focus })} />
        <Chips scroll name="Level" options={same(TIERS)} value={[w.tier]} onChange={(tier) => setW({ ...w, tier })} />
      </div>
      <Title aside={w.items.length ? `${minutesOf(w.items, find)} min` : undefined}>Exercises</Title>
      <ItemsEditor items={w.items} onChange={(f) => setW((x) => ({ ...x, items: f(x.items) }))} />
    </Screen>
  )
}
