import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Calendar } from './desk/Calendar'
import { Shell } from './desk/Shell'
import { useFocusEnd } from './extras/Focus'
import { openedFromReset } from './lib/cloud'
import { tick } from './lib/haptics'
import { occurrenceDay, repeats, ruleInline, seriesOf } from './lib/repeat'
import { dropOne, endBefore } from './lib/series'
import { add, getState, put, remove, restore, useStore } from './lib/store'
import { longDate, relInline } from './lib/time'
import type { Draft, Entry } from './lib/types'
import { useWide } from './lib/wide'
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
import { Toast, type Message } from './ui/Toast'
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
const KEYS: Record<string, Route['name']> = { n: 'newEvent', m: 'meals', f: 'focus', w: 'review', '?': 'keys' }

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
  const [toast, setToast] = useState<Message | null>(null)
  const [stack, setStack] = useState<Route[]>([])
  const [note, setNote] = useState('')
  const app = useRef<HTMLDivElement>(null)
  const nav = useMemo<Nav>(() => ({
    push: (r) => { setToast(null); setStack((s) => [...s, r]) },
    pop: () => { ghost(app.current, true); setStack((s) => s.slice(0, -1)) },
    replace: (r) => { ghost(app.current, false); setStack((s) => [...s.slice(0, -1), r]) },
    home: () => { ghost(app.current, true); setStack([]) },
  }), [])
  const wide = useWide()
  const pane = useRef<HTMLDivElement>(null)
  const say = useCallback((text: string, undo: () => void) => setToast({ id: Date.now(), text, undo }), [])
  useFocusEnd(say)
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
    if (!track.current) return i === current.current ? pane.current?.scrollTo({ top: 0, behavior: 'smooth' }) : setTab(i)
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
  // A window made narrow gets the phone pages, which have to be put on the tab that was open.
  const was = useRef(wide)
  useLayoutEffect(() => {
    if (was.current && !wide && track.current) jump(current.current)
    was.current = wide
  }, [wide, jump, track])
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

  // A password reset link from an email opens the app here.
  useEffect(() => { void openedFromReset().then((reset) => { if (reset) nav.push({ name: 'account', reset }) }) }, [nav])

  const day = useMemo(() => ({ entries, today, log: onLog, open: onOpen, say }), [entries, today, onLog, onOpen, say])

  const opened = openId ? entries.find((e) => e.id === seriesOf(openId)) : undefined
  const covered = !!opened || settings || assistant || stack.length > 0

  useEffect(() => {
    if (!wide) return
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      const top = [...app.current?.querySelectorAll<HTMLElement>(':scope > .page:not(.page-out, .page-still)') ?? []].at(-1)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!covered) nav.push({ name: 'search' })
        return
      }
      // A click beside everything leaves a page without the keyboard, so Escape is caught here as well.
      if (e.key === 'Escape' && at === document.body && stack.length && !opened && !settings && !assistant) return top?.querySelector<HTMLElement>('[aria-label=Back]')?.click()
      if (covered || e.ctrlKey || e.metaKey || e.altKey || e.repeat || at.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === '/') { e.preventDefault(); input.current?.focus() }
      else if (/^[1-5]$/.test(e.key)) go(+e.key - 1)
      else {
        const name = KEYS[e.key.toLowerCase()]
        if (!name) return
        // Otherwise the letter would be typed into the window it opens.
        e.preventDefault()
        nav.push((name === 'newEvent' || name === 'meals' ? { name, day: today } : { name }) as Route)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [wide, covered, stack.length, opened, settings, assistant, go, nav, today])

  // A backup can be dropped anywhere on the window.
  useEffect(() => {
    if (!wide) return
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    const drop = async (e: DragEvent) => {
      const file = e.dataTransfer?.files[0]
      if (!file) return
      e.preventDefault()
      try {
        const r = restore(await file.text())
        setNote(`Imported ${r.added} new, updated ${r.updated}${r.skipped ? `, skipped ${r.skipped} unreadable` : ''}.`)
      } catch (x) { setNote((x as Error).message) }
    }
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    return () => { removeEventListener('dragover', over); removeEventListener('drop', drop) }
  }, [wide])
  useEffect(() => {
    if (!note) return
    const id = setTimeout(() => setNote(''), 6000)
    return () => clearTimeout(id)
  }, [note])
  if (!ready) return null

  const openSettings = () => { tick(); setSettings(true) }
  const openAssistant = __ASSISTANT__ ? () => { tick(); setToast(null); setAssistant(true) } : undefined
  const view = { entries, targets, today, latest, onOpen, onDelete, onLog, onType, onTab: go }
  const bar1 = <Omnibar entries={typed} input={input} text={text} setText={setText} onLog={onLog} onFocus={() => setToast(null)} />
  const Wide = tab === 2 ? Calendar : TABS[tab].View

  return (
    <NavContext value={nav}><DayContext value={day}>
    <div ref={app} className={`app ${wide ? 'desk' : ''}`}>
      {wide ? (
        <Shell labels={LABELS} tab={tab} onPick={go} onSettings={openSettings} onAssistant={openAssistant} bar={bar1} covered={covered} error={error} pane={pane}><Wide {...view} /></Shell>
      ) : <div className="flex min-h-0 flex-1 flex-col" inert={covered}>
        {!keyboard && (
          <Header name={name} onAssistant={openAssistant} onSettings={openSettings} />
        )}
        {error && <p role="alert" className="mx-4 mb-2 shrink-0 rounded-[16px] bg-hot px-4 py-3 text-[14px] font-semibold text-black">{error}</p>}
        <main {...pager.handlers} onPointerDownCapture={() => endSlide.current()} className="pager min-h-0 flex-1">
          <div ref={track} className="track">
          {TABS.map(({ label, View }, i) => (
            <div key={label} role="tabpanel" aria-label={label} aria-hidden={i !== tab}>
              <View {...view} />
            </div>
          ))}
          </div>
        </main>
        {/* Floats over the pages so they show through the glass. */}
        <div className={`absolute inset-x-0 bottom-0 z-10 ${keyboard ? 'bg-gradient-to-t from-bg from-50% to-transparent pb-1.5' : 'pb-[var(--dock-gap)]'}`}>
          <div className="relative">
            {toast && !stack.length && <div key={toast.id} role="status" className="absolute inset-x-3 bottom-full pb-2"><Toast toast={toast} onDone={() => setToast(null)} /></div>}
            {bar1}
          </div>
          {!keyboard && (
            <TabBar ref={bar} labels={LABELS} tab={tab} onPick={go}
              onGrab={() => { endSlide.current(); pager.begin() }} onDrag={pager.place} onDrop={pager.settle} />
          )}
        </div>
      </div>}
      {opened && <EntrySheet key={opened.id} entry={opened} today={today} onClose={() => setOpenId(null)} 
        date={occurrenceDay(openId!)} onDelete={(date, later) => onDelete(date ? { ...opened, id: `${opened.id}@${date}` } : opened, later)} />}
      {assistant && <AssistantSheet entries={entries} targets={targets} today={today} keyboard={keyboard} chat={chat} setChat={setChat} onAdd={onLog} onClose={() => setAssistant(false)} />}
      {settings && <SettingsSheet targets={targets} name={name} count={entries.length} onClose={() => setSettings(false)} />}
      <Screens stack={stack} under={!!opened || settings || assistant} />
      {(toast || note) && (wide || stack.length > 0) && (
        <div key={toast?.id ?? note} role="status" className={`absolute left-1/2 z-40 -translate-x-1/2 ${wide ? 'bottom-6 w-[420px]' : 'bottom-[max(88px,calc(env(safe-area-inset-bottom)+76px))] w-[calc(100%-24px)]'}`}>
          {toast ? <Toast toast={toast} onDone={() => setToast(null)} /> : <p className="rise rounded-[16px] border border-fill bg-line px-4 py-3 text-center text-[14px]">{note}</p>}
        </div>
      )}
    </div>
    </DayContext></NavContext>
  )
}
