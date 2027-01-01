import { useEffect, useState } from 'react'
import { Pause, Play, Square, Timer } from 'lucide-react'
import { clock, focusEntry, isOver, leftOf, pause, resume, startAt, workedOf, type Focus } from '../lib/focus'
import { tick } from '../lib/haptics'
import { focusTopic, minutesLabel } from '../lib/parse'
import { queue, statsFor } from '../lib/stats'
import { change, getState, put, setFocus, useStore } from '../lib/store'
import { addDays, startOfWeek, zoned } from '../lib/time'
import { isWide } from '../lib/wide'
import { Button, Chip, Chips, field, Screen, Stepper, Title, useDay, useNav } from '../training/ui'
import { useClock } from '../ui/hooks'
import { Card, Empty, Ring } from '../ui/kit'
import type { ViewProps } from '../views/shared'

/* ---------- running ---------- */

let sound: AudioContext | undefined
/** Browsers only allow sound after a tap, so it is set up when the timer starts. */
function readySound() {
  try { sound ??= new AudioContext(); void sound.resume() } catch { /* no sound on this device */ }
}
function ring() {
  tick(200)
  if (!sound) return
  for (const [i, hz] of [660, 880, 1100].entries()) {
    const t = sound.currentTime + i * 0.22, o = sound.createOscillator(), g = sound.createGain()
    o.frequency.value = hz
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    o.connect(g).connect(sound.destination)
    o.start(t)
    o.stop(t + 0.55)
  }
}

export function start(minutes: number, topic?: string) {
  tick(20)
  readySound()
  // A computer can tell you when the window is in the background.
  if (isWide() && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
  setFocus(startAt(Date.now(), minutes, topic))
}
/** Ends the timer and logs what was done. */
function finish(f: Focus, say: (text: string, undo: () => void) => void) {
  const entry = focusEntry(f, Date.now())
  setFocus(null)
  if (!entry) return
  put(entry)
  say(`${minutesLabel((entry as { value: number }).value)} of focus logged`, () => change([], [entry.id]))
}

/** Watches the running timer, also for the time the app was closed. */
export function useFocusEnd(say: (text: string, undo: () => void) => void) {
  const { focus, ready } = useStore()
  useEffect(() => {
    if (!ready || !focus) return
    const check = () => {
      const f = getState().focus
      if (!f) return
      const now = Date.now()
      if (isOver(f, now)) {
        // After a long time away a sound would only confuse.
        if (now - f.end < 90_000) {
          ring()
          if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
            try { new Notification('Focus time is up', { body: f.topic ?? `${f.minutes} minutes done`, icon: './icon-192-2.png' }) } catch { /* only allowed elsewhere on phones */ }
          }
        }
        finish(f, say)
      } else if (isWide()) document.title = `${clock(leftOf(f, now))} ${f.topic ?? 'Focus'}`
    }
    check()
    const id = setInterval(check, 500)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); document.title = 'Comet' }
  }, [focus, ready, say])
}

/** The time left, for small places. */
export const Countdown = ({ f }: { f: Focus }) => <>{clock(leftOf(f, useClock()))}</>

/* ---------- screens ---------- */

function Controls({ f, big }: { f: Focus; big?: boolean }) {
  const { say } = useDay()
  const paused = f.left !== undefined
  const look = `press grid shrink-0 place-items-center rounded-full ${big ? 'size-16' : 'size-12'}`
  return (
    <div className="flex items-center gap-3">
      <button aria-label={paused ? 'Resume' : 'Pause'} className={`${look} bg-hot text-black`} onClick={() => { tick(12); readySound(); setFocus(paused ? resume(f, Date.now()) : pause(f, Date.now())) }}>
        {paused ? <Play size={big ? 26 : 20} fill="currentColor" /> : <Pause size={big ? 26 : 20} fill="currentColor" />}</button>
      <button aria-label="Stop and log" className={`${look} bg-line`} onClick={() => { tick(12); finish(f, say) }}><Square size={big ? 22 : 17} fill="currentColor" /></button>
    </div>
  )
}

export function FocusCard({ entries, today }: ViewProps) {
  const { focus: f } = useStore()
  const nav = useNav()
  const done = statsFor(entries, today).focus
  const open = () => { tick(); nav.push({ name: 'focus' }) }
  return (
    <Card title="Focus timer" Icon={Timer} aside={done > 0 && `${minutesLabel(done)} today`}>
      {f ? (
        <div className="mt-2 flex items-center gap-3">
          <button onClick={open} className="press min-w-0 flex-1 text-left">
            <span className="display block text-[52px] leading-[50px]"><Countdown f={f} /></span>
            <span className="block truncate text-[13px] text-mute">{f.left !== undefined ? 'Paused' : f.topic ?? `of ${f.minutes} minutes`}</span>
          </button>
          <Controls f={f} />
        </div>
      ) : (
        <div className="mt-2.5 flex gap-1.5">
          {[15, 25, 45].map((m) => <button key={m} onClick={() => start(m)} className="press h-12 min-w-0 flex-1 rounded-[12px] bg-line font-semibold" aria-label={`Start ${m} minutes`}>{m} min</button>)}
          <button onClick={open} className="press h-12 min-w-0 flex-1 rounded-[12px] font-semibold text-hot-text">More</button>
        </div>
      )}
    </Card>
  )
}

function Running({ f }: { f: Focus }) {
  const now = useClock()
  const left = leftOf(f, now)
  return (
    <div className="grid justify-items-center pt-6">
      <Ring share={1 - left / (f.minutes * 6e4)} size={260} width={16}>
        <div className="display text-[72px] leading-[70px]" role="timer">{clock(left)}</div>
        <div className="text-[14px] text-mute">{f.left !== undefined ? 'Paused' : `until ${zoned(f.end).time}`}</div>
      </Ring>
      <p className="min-h-6 max-w-full truncate px-4 pb-5 pt-6 text-[20px] font-bold">{f.topic ?? 'Focus'}</p>
      <Controls f={f} big />
      <p className="pt-5 text-center text-[13px] text-mute">{workedOf(f, now) < 1 ? 'Stopping in the first minute logs nothing.' : `Stopping now logs ${minutesLabel(workedOf(f, now))}.`}</p>
    </div>
  )
}

export function FocusPage({ topic: given }: { topic?: string }) {
  const { focus: f } = useStore()
  const { entries, today, open } = useDay()
  const [minutes, setMinutes] = useState(25)
  const [topic, setTopic] = useState(given ?? '')
  const tasks = queue(entries, today).open.slice(0, 6)
  const log = entries.filter((e) => e.kind === 'metric' && e.metric === 'focus' && e.day === today).sort((a, b) => b.created - a.created)
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today), i)).filter((d) => d <= today).reduce((a, d) => a + statsFor(entries, d).focus, 0)
  if (f) return <Screen title="Focus timer"><Running f={f} /></Screen>
  return (
    <Screen title="Focus timer" footer={<Button className="w-full" onClick={() => start(minutes, topic)}><Play size={19} fill="currentColor" /> Start {minutes} minutes</Button>}>
      <Chips name="Length" options={['15', '25', '45', '60', '90'].map((m) => [m, `${m} min`] as const)} value={[String(minutes)]} onChange={(m) => setMinutes(+m)} />
      <div className="card mt-2 p-3"><Stepper label="Minutes" value={minutes} min={1} max={240} step={5} unit="minutes" onChange={(v) => setMinutes(Math.round(v))} /></div>
      <Title aside="Optional">What are you working on?</Title>
      <input className={field} value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} aria-label="Working on" placeholder="Name it, or pick a task" enterKeyHint="done" autoComplete="off"
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      {tasks.length > 0 && <div className="flex flex-wrap gap-x-2 pt-1">{tasks.map((t) => <Chip key={t.id} on={topic === t.title} onClick={() => setTopic(topic === t.title ? '' : t.title)}>{t.title.length > 34 ? `${t.title.slice(0, 33)}…` : t.title}</Chip>)}</div>}
      <Title aside={week > 0 && `${minutesLabel(week)} this week`}>Today</Title>
      {log.map((e) => (
        <button key={e.id} onClick={() => open(e)} className="press-row card mb-2 flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left">
          <span className="min-w-0 truncate font-semibold">{focusTopic(e.text) || 'Focus'}</span><span className="shrink-0 text-[14px] text-mute">{minutesLabel((e as { value: number }).value)}, {e.time}</span>
        </button>
      ))}
      {!log.length && <Empty>No focus time yet today. You can also type “focus 25m taxes”.</Empty>}
      <p className="pt-3 text-[13px] text-mute">The time keeps counting when you leave or close Comet, but it can only ring while it’s open.</p>
    </Screen>
  )
}
