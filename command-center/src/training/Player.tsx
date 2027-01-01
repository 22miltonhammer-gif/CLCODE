import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play, Repeat2, SkipForward, Square, Timer, Undo2, X } from 'lucide-react'
import { tick } from '../lib/haptics'
import { Empty } from '../ui/kit'
import { amountOf, better, lastTime, records, setLabel, topMuscles } from './stats'
import { activeSession, logSet, putSession, removeSession, removeSet, uid } from './store'
import { isLoaded, MUSCLES, type Effort, type Exercise, type Session, type SetLog } from './types'
import { Button, Danger, goalLabel, Row, Screen, Stepper, Title, useNav, useTraining } from './ui'
import { targetFor } from './workouts'

/** Time away longer than this isn't counted as training. */
const GAP = 10 * 60_000
const count = (s: Session, now = Date.now()): Session => ({ ...s, ms: s.ms + (s.paused ? 0 : Math.max(0, Math.min(GAP, now - s.seen))), seen: now })
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

let audio: AudioContext | undefined
/** Sound only works on iPhone once a tap has unlocked it. */
const unlock = () => { try { audio ??= new AudioContext(); void audio.resume() } catch { /* no sound here */ } }
function beep() {
  tick(40)
  if (audio?.state !== 'running') return
  for (const at of [0, 0.18]) {
    const o = audio.createOscillator(), g = audio.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.15, audio.currentTime + at)
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + at + 0.14)
    o.connect(g).connect(audio.destination)
    o.start(audio.currentTime + at)
    o.stop(audio.currentTime + at + 0.15)
  }
}

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    const f = () => setNow(Date.now())
    f()
    const id = setInterval(f, 250)
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [on])
  return now
}
/** Keeps the screen on while training, where the phone allows it. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined, gone = false
    const ask = () => {
      if (document.hidden) return
      navigator.wakeLock?.request('screen').then((l) => { if (gone) void l.release(); else lock = l }).catch(() => {})
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [])
}

function Rest({ s, next }: { s: Session; next: string }) {
  const now = useNow(!s.paused)
  const left = Math.ceil((s.restUntil! - (s.paused ? s.seen : now)) / 1000)
  const over = left <= 0
  const change = (restUntil?: number) => putSession({ ...count(s), restUntil })
  const rang = useRef(over)
  useEffect(() => {
    if (!over || s.paused) return
    if (!rang.current) beep()
    change(undefined)
  }, [over])
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 py-6 text-center">
      <p className="text-[17px] font-semibold text-soft">Rest</p>
      <p role="timer" className="display text-[120px] leading-[110px] text-hot">{clock(Math.max(0, left))}</p>
      <p className="text-soft"><span className="text-mute">Next: </span>{next}</p>
      <div className="mt-4 flex w-full gap-2">
        <Button kind="plain" className="!min-h-14 flex-1" onClick={() => change(s.restUntil! + 15_000)}>Add 15 s</Button>
        <Button className="!min-h-14 flex-1" onClick={() => change(undefined)}>Skip rest</Button>
      </div>
    </div>
  )
}

/** Counts up, and signals when the target is reached. */
function Watch({ target, paused, onStop }: { target: number; paused?: boolean; onStop: (sec: number) => void }) {
  const [from, setFrom] = useState<number | null>(null)
  const now = useNow(from !== null)
  const sec = from === null ? 0 : Math.max(0, Math.floor((now - from) / 1000))
  const hit = sec >= target
  useEffect(() => { if (hit) beep() }, [hit])
  useEffect(() => { if (paused && from !== null) { onStop(Math.max(1, sec)); setFrom(null) } }, [paused])
  if (from === null) return <Button kind="plain" className="w-full !min-h-14" onClick={() => { unlock(); setFrom(Date.now()) }}><Timer size={20} /> Start timer</Button>
  return (
    <button onClick={() => { tick(12); onStop(Math.max(1, sec)); setFrom(null) }}
      className={`press flex min-h-[72px] w-full items-center justify-center gap-4 rounded-[16px] border-2 ${hit ? 'border-hot bg-hot text-black' : 'border-hot text-fg'}`}>
      <span role="timer" className="display text-[48px] leading-none">{clock(sec)}</span>
      <span className="flex items-center gap-1.5 font-bold"><Square size={16} fill="currentColor" /> Stop</span>
    </button>
  )
}

function SetForm({ s, ex, done }: { s: Session; ex: Exercise; done: SetLog[] }) {
  const { t } = useTraining()
  const item = s.items[s.at]
  const before = lastTime(t, ex.id)
  const prev = done.at(-1)
  const [amount, setAmount] = useState(item.target)
  const [weight, setWeight] = useState(prev?.weight ?? item.weight ?? before.at(-1)?.set.weight ?? 0)
  const [loaded, setLoaded] = useState(isLoaded(ex) || !!weight)
  const timed = ex.unit === 'seconds'

  const log = (effort: Effort) => {
    unlock()
    const now = Date.now()
    const set: SetLog = { id: uid(), session: s.id, exercise: ex.id, item: s.at, at: now, effort, [ex.unit]: amount, ...(loaded && weight > 0 && { weight }) }
    const full = done.length + 1 >= item.sets
    const at = full ? s.at + 1 : s.at
    logSet({ ...count(s, now), at, restUntil: at < s.items.length && item.rest ? now + item.rest * 1000 : undefined }, set)
  }
  return (
    <>
      <div className="mt-4 space-y-3">
        <Stepper big label={timed ? 'Seconds' : 'Reps'} unit={`${timed ? 'seconds' : 'reps'}${ex.sided ? ' each side' : ''}`} value={amount} min={1} max={timed ? 3600 : 500} step={timed ? 5 : 1} onChange={(v) => setAmount(Math.round(v))} />
        {loaded ? <Stepper big label="Weight" unit="kg" value={weight} max={500} step={2.5} onChange={setWeight} />
          : <button onClick={() => { tick(); setLoaded(true) }} className="press mx-auto block h-11 px-4 text-[14px] font-semibold text-hot-text">Add weight</button>}
        {timed && <Watch target={item.target} paused={s.paused} onStop={setAmount} />}
      </div>
      <p className="mb-2 mt-4 text-center font-semibold">Set done. How did it feel?</p>
      <div className="grid grid-cols-3 gap-2">
        {(['easy', 'good', 'hard'] as const).map((e) => (
          <button key={e} onClick={() => { tick(20); log(e) }} className={`press min-h-16 rounded-[16px] text-[19px] font-bold ${e === 'good' ? 'bg-hot text-black' : 'bg-line'}`}>{e[0].toUpperCase() + e.slice(1)}</button>
        ))}
      </div>
    </>
  )
}

export function Player() {
  const { t, find } = useTraining()
  const nav = useNav()
  const s = activeSession(t)
  useAwake()
  const now = useNow(!!s && !s.paused)
  if (!s) return <Screen title="Workout"><Empty>No workout is running. Start one from the Training tab.</Empty></Screen>

  const sets = t.sets.filter((x) => x.session === s.id)
  const over = s.at >= s.items.length
  const item = s.items[s.at]
  const ex = item && find(item.ex)
  const done = sets.filter((x) => x.item === s.at)
  const last = ex ? lastTime(t, ex.id) : []
  const elapsed = (s.ms + (s.paused ? 0 : Math.max(0, Math.min(GAP, now - s.seen)))) / 1000
  const latest = sets.reduce<SetLog | undefined>((a, b) => (!a || b.at > a.at ? b : a), undefined)

  const go = (at: number) => putSession({ ...count(s), at, restUntil: undefined })
  const finish = () => {
    if (!sets.length) { removeSession(s.id); nav.home(); return }
    putSession({ ...count(s), finished: Date.now(), restUntil: undefined, paused: undefined })
    nav.home(); nav.push({ name: 'summary', id: s.id })
  }
  const pause = () => {
    tick(12)
    const c = count(s)
    putSession(s.paused ? { ...c, paused: undefined, restUntil: s.restUntil && s.restUntil + (c.seen - s.seen) } : { ...c, paused: true })
  }
  const swap = (id: string) => {
    const e = find(id)!
    const fresh = { ex: id, sets: Math.max(1, item.sets - done.length), rest: item.rest, target: targetFor(e, t.profile.tier) }
    // Sets already done stay with the exercise they were done with.
    const items = done.length ? [...s.items.slice(0, s.at), { ...item, sets: done.length }, fresh, ...s.items.slice(s.at + 1)] : s.items.with(s.at, fresh)
    const shift = done.length ? 1 : 0
    const c = { ...count(s), items, at: s.at + shift, restUntil: undefined }
    // Later exercises move one place, so their sets have to follow.
    if (shift) putSession(c, sets.map((x) => (x.item > s.at ? { ...x, item: x.item + 1 } : x)))
    else putSession(c)
  }
  const undo = () => { if (!latest) return; tick(12); removeSet(latest.id); go(latest.item) }
  const tool = 'press flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] bg-card text-[12px] font-semibold text-soft disabled:opacity-35'

  return (
    <Screen title={s.title} onBack={nav.home} aside={<>
      <span className="display pr-1 text-[20px] text-soft" aria-label="Time">{clock(elapsed)}</span>
      <button aria-label={s.paused ? 'Resume' : 'Pause'} onClick={pause} className={`press grid size-11 place-items-center rounded-full ${s.paused ? 'bg-hot text-black' : 'bg-line'}`}>{s.paused ? <Play size={19} fill="currentColor" /> : <Pause size={19} fill="currentColor" />}</button>
    </>} footer={over ? <Button className="w-full !min-h-14 text-[18px]" onClick={finish}><Check size={20} /> Finish workout</Button> : <div className="flex gap-2">
      <button className={tool} disabled={!latest} onClick={undo}><Undo2 size={18} />Undo set</button>
      <button className={tool} onClick={() => { tick(); nav.push({ name: 'library', title: 'Swap exercise', near: item.ex, pick: swap }) }}><Repeat2 size={18} />Swap</button>
      <button className={tool} onClick={() => { tick(); go(s.at + 1) }}><SkipForward size={18} />Skip</button>
      <button className={tool} onClick={() => { tick(); go(s.items.length) }}><X size={18} />End</button>
    </div>}>
      <div className="flex gap-1" role="group" aria-label="Exercises">
        {s.items.map((i, k) => {
          const n = sets.filter((x) => x.item === k).length
          return (
            <button key={k} onClick={() => { tick(); go(k) }} aria-label={`${find(i.ex)?.name}: ${n} of ${i.sets} sets`} aria-current={k === s.at} className="flex h-11 min-w-0 flex-1 items-center">
              <span className={`h-2 w-full overflow-hidden rounded-full bg-fill ${k === s.at ? 'outline-2 outline-offset-2 outline-white' : ''}`}><i className="block h-full bg-hot" style={{ width: `${Math.min(1, n / i.sets) * 100}%` }} /></span>
            </button>
          )
        })}
      </div>
      {s.paused && <p role="status" className="my-2 rounded-[14px] bg-line px-4 py-3 text-center font-semibold">Paused. Tap play to go on.</p>}
      {over ? (
        <div className="py-8 text-center">
          <p className="display text-[56px] leading-[52px]">{sets.length ? 'That’s all' : 'Nothing logged'}</p>
          <p className="mt-2 text-soft">{sets.length ? `${sets.length} ${sets.length === 1 ? 'set' : 'sets'} in ${clock(elapsed)}. Finish to save it to your history.` : 'Finishing now won’t save anything. Tap a bar above to go back to an exercise.'}</p>
          {s.items.length > 0 && <Button kind="plain" className="mx-auto mt-5" onClick={() => go(Math.max(0, s.items.findIndex((i, k) => sets.filter((x) => x.item === k).length < i.sets)))}>Back to the workout</Button>}
          {sets.length > 0 && <Danger className="mt-3" sure="Tap again to delete these sets" onClick={() => { removeSession(s.id); nav.home() }}>Discard workout</Danger>}
        </div>
      ) : s.restUntil && ex ? <Rest key={s.restUntil} s={s} next={`${ex.name}, set ${done.length + 1} of ${item.sets}`} /> : ex ? (
        <div>
          <button onClick={() => { tick(); nav.push({ name: 'exercise', id: ex.id }) }} className="press block min-h-11 w-full text-left">
            <h3 className="display text-[44px] uppercase leading-[40px]">{ex.name}</h3>
          </button>
          <p className="mt-2 text-[17px] font-semibold">{done.length >= item.sets ? `Extra set ${done.length + 1}` : `Set ${done.length + 1} of ${item.sets}`}<span className="font-normal text-mute">, goal {goalLabel(ex, item).replace(/^\d+ × /, '')}</span></p>
          <p className="text-[14px] text-mute">{last.length ? `Last time: ${last.map((r) => setLabel(ex, r.set)).join(', ')}` : 'First time. Pick what feels right.'}</p>
          {done.length > 0 && <p className="text-[14px] text-hot-text">Done: {done.map((x) => setLabel(ex, x)).join(', ')}</p>}
          <SetForm key={`${s.at} ${ex.id} ${done.length}`} s={s} ex={ex} done={done} />
          <p className="mt-5 text-[14px] leading-5 text-soft">{ex.how}</p>
          {ex.mistakes && <p className="mt-1 text-[14px] leading-5 text-mute">Common mistakes: {ex.mistakes}</p>}
        </div>
      ) : <Empty>This exercise no longer exists. Skip it.</Empty>}
    </Screen>
  )
}

export function Summary({ id }: { id: string }) {
  const { t, find } = useTraining()
  const nav = useNav()
  const s = t.sessions.find((x) => x.id === id)
  if (!s) return <Screen title="Workout"><Empty>This workout was deleted.</Empty></Screen>
  const sets = t.sets.filter((x) => x.session === id)
  // A record needs an earlier session to beat.
  const before = new Map(records({ ...t, sessions: t.sessions.filter((x) => x.id !== id) }).map((r) => [r.ex.id, r.set]))
  const fresh = records(t).filter((r) => { const b = before.get(r.ex.id); return r.session.id === id && b && better(r.ex, r.set, b) })
  const by = new Map<string, number>()
  for (const x of sets) by.set(x.exercise, (by.get(x.exercise) ?? 0) + 1)
  const muscles = topMuscles([...by].map(([ex, n]) => ({ ex, sets: n, target: 1, rest: 0 })), find, 5)
  return (
    <Screen title={s.title} footer={<Button className="w-full" onClick={nav.home}>Done</Button>}>
      <div className="rounded-[16px] bg-hot p-4 text-black">
        <p className="display text-[56px] uppercase leading-[52px]">Workout<br />saved</p>
        <p className="mt-3 text-[17px] font-semibold">{sets.length} {sets.length === 1 ? 'set' : 'sets'}{s.ms >= 30_000 && ` in ${Math.round(s.ms / 60000)} min`}</p>
      </div>
      {fresh.length > 0 && <><Title>New records</Title>{fresh.map((r) => <p key={r.ex.id} className="card mb-2 px-4 py-3"><b>{r.ex.name}</b> <span className="text-soft">{setLabel(r.ex, r.set)}, was {amountOf(r.ex, before.get(r.ex.id)!)}{before.get(r.ex.id)!.weight ? ` at ${before.get(r.ex.id)!.weight} kg` : ''}</span></p>)}</>}
      {muscles.length > 0 && <><Title>Muscles trained</Title><p className="text-soft">{muscles.map((m) => MUSCLES[m]).join(', ')}</p></>}
      <Title>Sets</Title>
      {[...by].map(([ex, n]) => { const e = find(ex); return e && <Row key={ex} title={e.name} detail={sets.filter((x) => x.exercise === ex).map((x) => setLabel(e, x)).join(', ')} right={<span className="grid w-16 place-items-center text-[13px] text-mute">{n} {n === 1 ? 'set' : 'sets'}</span>} onClick={() => nav.push({ name: 'exercise', id: ex })} /> })}
      <Button kind="plain" className="mt-2 w-full" onClick={() => nav.push({ name: 'session', id })}>Edit this workout</Button>
    </Screen>
  )
}
