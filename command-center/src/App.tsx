import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { tick } from './lib/haptics'
import { occurrenceDay, repeats, ruleInline, seriesOf } from './lib/repeat'
import { dropOne, endBefore } from './lib/series'
import { add, getState, put, remove, useStore } from './lib/store'
import { longDate, relInline } from './lib/time'
import type { Draft, Entry } from './lib/types'
import { AssistantSheet, EMPTY_CHAT } from './ui/AssistantSheet'
import { EntrySheet } from './ui/EntrySheet'
import { useKeyboard, useToday } from './ui/hooks'
import { KIND } from './ui/kit'
import { ghost, slideTabs } from './ui/motion'
import { usePager } from './ui/usePager'
import { Omnibar } from './ui/Omnibar'
import { SettingsSheet } from './ui/SettingsSheet'
import { TabBar, type TabBarHandle } from './ui/TabBar'
import { Header } from './ui/Header'
import { Agenda } from './views/Agenda'
import { Execute } from './views/Execute'
import { Fuel } from './views/Fuel'
import { Matrix } from './views/Matrix'
import { Training } from './training/Home'
import { Screens } from './training/Screens'
import { sessionEntries, sessionIdOf } from './training/stats'
import { putSession, removeSession } from './training/store'
import { DayContext, NavContext, type Nav, type Route } from './training/ui'

const TABS = [
  { label: 'Today', View: Execute },
  { label: 'Nutrition', View: Fuel },
  { label: 'Agenda', View: Agenda },
  { label: 'Matrix', View: Matrix },
  { label: 'Training', View: Training },
]
const LABELS = TABS.map((t) => t.label)
type Toast = { id: number; text: string; undo: () => void }

export function App() {
  const { ready, entries: typed, training, targets, name, error } = useStore()
  // Workouts done in Training count everywhere that typed ones do.
  const entries = useMemo(() => [...typed, ...sessionEntries(training)], [typed, training.sessions, training.sets, training.exercises])
  const today = useToday()
  const keyboard = useKeyboard()
  const [tab, setTab] = useState(0)
  const [text, setText] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [assistant, setAssistant] = useState(false)
  const [chat, setChat] = useState(EMPTY_CHAT)
  const [latest, setLatest] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const [stack, setStack] = useState<Route[]>([])
  const app = useRef<HTMLDivElement>(null)
  const nav = useMemo<Nav>(() => ({
    push: (r) => { setToast(null); setStack((s) => [...s, r]) },
    pop: () => { ghost(app.current, true); setStack((s) => s.slice(0, -1)) },
    replace: (r) => { ghost(app.current, false); setStack((s) => [...s.slice(0, -1), r]) },
    home: () => { ghost(app.current, true); setStack([]) },
  }), [])
  const day = useMemo(() => ({ entries, today }), [entries, today])
  const bar = useRef<TabBarHandle>(null)
  const pager = usePager(TABS.length, bar, setTab)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // `tab` changes only once pages have come to rest, so the app does no work mid-swipe.
  const { jump, track, begin } = pager
  const endSlide = useRef(() => {})
  const current = useRef(tab)
  current.current = tab
  const go = useCallback((i: number) => {
    if (i === current.current) track.current!.children[i].scrollTo({ top: 0, behavior: 'smooth' })
    else {
      endSlide.current()
      const from = current.current
      jump(i)
      // The glass stays plain while pages move, as in a swipe.
      begin()
      setTab(i)
      endSlide.current = slideTabs(track.current!, from, i, () => bar.current?.moving(false))
    }
  }, [jump, track, begin])
  const onType = useCallback((t: string) => { setText(t); input.current?.focus() }, [])

  const onLog = useCallback((draft: Draft) => {
    const entry = add(draft)
    setLatest(entry.id)
    const when = entry.day === today ? '' : ` for ${relInline(entry.day, today)}`
    setToast({ id: Date.now(), text: repeats(entry) ? `${KIND[entry.kind].label} added, ${ruleInline(entry.repeat)}` : `${KIND[entry.kind].label} logged${when}`, undo: () => remove(entry.id) })
  }, [today])
  const onDelete = useCallback((entry: Entry, later?: boolean) => {
    const date = occurrenceDay(entry.id)
    const series = date && getState().entries.find((e) => e.id === seriesOf(entry.id))
    if (date && series && repeats(series)) {
      const undo = later ? endBefore(series, date) : dropOne(series, date)
      setOpenId(null)
      setToast({ id: Date.now(), text: `${later ? 'Ended before' : 'Removed on'} ${longDate(date)}${later ? '' : ' only'}`, undo })
      return
    }
    const id = sessionIdOf(entry)
    const { sessions, sets } = getState().training
    const session = id && sessions.find((s) => s.id === id)
    const own = sets.filter((s) => s.session === id)
    if (session) removeSession(session.id)
    else remove(entry.id)
    setOpenId(null)
    setToast({ id: Date.now(), text: `${KIND[entry.kind].label} deleted`, undo: () => (session ? putSession(session, own) : put(entry)) })
  }, [])
  const onOpen = useCallback((entry: Entry) => {
    tick()
    const id = sessionIdOf(entry)
    if (id) nav.push({ name: 'session', id })
    else setOpenId(entry.id)
  }, [nav])

  const opened = openId ? entries.find((e) => e.id === seriesOf(openId)) : undefined
  const covered = !!opened || settings || assistant || stack.length > 0
  if (!ready) return null

  return (
    <NavContext value={nav}><DayContext value={day}>
    <div ref={app} className="app">
      <div className="flex min-h-0 flex-1 flex-col" inert={covered}>
        {!keyboard && (
          <Header name={name} onAssistant={__ASSISTANT__ ? () => { tick(); setToast(null); setAssistant(true) } : undefined} onSettings={() => { tick(); setSettings(true) }} />
        )}
        {error && <p role="alert" className="mx-4 mb-2 shrink-0 rounded-[16px] bg-hot px-4 py-3 text-[14px] font-semibold text-black">{error}</p>}
        <main {...pager.handlers} onPointerDownCapture={() => endSlide.current()} className="pager min-h-0 flex-1">
          <div ref={track} className="track">
          {TABS.map(({ label, View }, i) => (
            <div key={label} role="tabpanel" aria-label={label} aria-hidden={i !== tab}>
              <View entries={entries} targets={targets} today={today} latest={latest} onOpen={onOpen} onDelete={onDelete}
                onLog={onLog} onType={onType} onTab={go} />
            </div>
          ))}
          </div>
        </main>
        {/* Floats over the pages so they show through the glass. */}
        <div className={`absolute inset-x-0 bottom-0 z-10 ${keyboard ? 'bg-gradient-to-t from-bg from-50% to-transparent pb-1.5' : 'pb-[var(--dock-gap)]'}`}>
          <div className="relative">
            {toast && (
              <div key={toast.id} role="status" className="absolute inset-x-3 bottom-full pb-2">
                <div className="rise flex h-12 items-center justify-between rounded-[16px] border border-fill bg-line pl-4 shadow-[0_8px_24px_rgba(0,0,0,.5)]">
                  <span className="text-[14px]">{toast.text}</span>
                  <button onClick={() => { tick(); toast.undo(); setToast(null) }} className="press h-11 px-4 text-[15px] font-bold text-hot-text">Undo</button>
                </div>
              </div>
            )}
            <Omnibar entries={typed} input={input} text={text} setText={setText} onLog={onLog} onFocus={() => setToast(null)} />
          </div>
          {!keyboard && (
            <TabBar ref={bar} labels={LABELS} tab={tab} onPick={go}
              onGrab={() => { endSlide.current(); pager.begin() }} onDrag={pager.place} onDrop={pager.settle} />
          )}
        </div>
      </div>
      {opened && <EntrySheet key={opened.id} entry={opened} today={today} onClose={() => setOpenId(null)} 
        date={occurrenceDay(openId!)} onDelete={(date, later) => onDelete(date ? { ...opened, id: `${opened.id}@${date}` } : opened, later)} />}
      {assistant && <AssistantSheet entries={entries} targets={targets} today={today} keyboard={keyboard} chat={chat} setChat={setChat} onAdd={onLog} onClose={() => setAssistant(false)} />}
      {settings && <SettingsSheet targets={targets} name={name} count={entries.length} onClose={() => setSettings(false)} />}
      <Screens stack={stack} />
    </div>
    </DayContext></NavContext>
  )
}
