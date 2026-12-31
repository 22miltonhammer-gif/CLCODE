import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, ChartNoAxesColumn, ListTodo, Utensils } from 'lucide-react'
import { tick } from './lib/haptics'
import { add, put, remove, useStore } from './lib/store'
import { relDay } from './lib/time'
import type { Draft, Entry } from './lib/types'
import { EntrySheet } from './ui/EntrySheet'
import { useKeyboard, useToday } from './ui/hooks'
import { KIND } from './ui/kit'
import { Omnibar } from './ui/Omnibar'
import { SettingsSheet } from './ui/SettingsSheet'
import { StatusBar } from './ui/StatusBar'
import { Agenda } from './views/Agenda'
import { Execute } from './views/Execute'
import { Fuel } from './views/Fuel'
import { Matrix } from './views/Matrix'

const TABS = [
  { label: 'Execute', Icon: ListTodo, View: Execute },
  { label: 'Nutrition', Icon: Utensils, View: Fuel },
  { label: 'Agenda', Icon: CalendarDays, View: Agenda },
  { label: 'Matrix', Icon: ChartNoAxesColumn, View: Matrix },
]
type Toast = { id: number; text: string; undo: () => void }

export function App() {
  const { ready, entries, targets, error } = useStore()
  const today = useToday()
  const keyboard = useKeyboard()
  const [tab, setTab] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [latest, setLatest] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const pager = useRef<HTMLElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // The tab marker follows the finger, so it is moved outside React.
  const onScroll = () => {
    const el = pager.current!
    const at = el.scrollLeft / el.clientWidth
    marker.current!.style.transform = `translateX(${at * 100}%)`
    setTab(Math.max(0, Math.min(TABS.length - 1, Math.round(at))))
  }
  const go = (i: number) => {
    tick()
    const el = pager.current!
    if (i === tab) el.children[i].scrollTo({ top: 0, behavior: 'smooth' })
    else el.scrollTo({ left: i * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const onLog = (draft: Draft) => {
    const entry = add(draft)
    setLatest(entry.id)
    const when = entry.day === today ? '' : ` for ${relDay(entry.day, today).replace(/^[TY]/, (c) => c.toLowerCase())}`
    setToast({ id: Date.now(), text: `${KIND[entry.kind].label} logged${when}`, undo: () => remove(entry.id) })
  }
  const onDelete = useCallback((entry: Entry) => {
    remove(entry.id)
    setOpenId(null)
    setToast({ id: Date.now(), text: `${KIND[entry.kind].label} deleted`, undo: () => put(entry) })
  }, [])
  const onOpen = useCallback((entry: Entry) => { tick(); setOpenId(entry.id) }, [])

  const opened = entries.find((e) => e.id === openId)
  const covered = !!opened || settings
  if (!ready) return null

  return (
    <div className="app">
      <div className="flex min-h-0 flex-1 flex-col" inert={covered}>
        {!keyboard && (
          <StatusBar entries={entries} targets={targets} today={today} onRing={() => go(1)} onSettings={() => { tick(); setSettings(true) }} />
        )}
        {error && <p role="alert" className="shrink-0 border-b border-amber bg-raised px-3 py-2 text-[14px] text-amber">{error}</p>}
        <main ref={pager} onScroll={onScroll} className="pager min-h-0 flex-1">
          {TABS.map(({ label, View }, i) => (
            <div key={label} role="tabpanel" aria-label={label} inert={i !== tab}>
              <View entries={entries} targets={targets} today={today} latest={latest} onOpen={onOpen} onDelete={onDelete} />
            </div>
          ))}
        </main>
        <div className="relative shrink-0">
          {toast && (
            <div key={toast.id} role="status" className="absolute inset-x-0 bottom-full overflow-hidden">
              <div className="rise flex h-11 items-center justify-between border-t border-edge bg-raised pl-3">
                <span className="text-[14px]">{toast.text}</span>
                <button onClick={() => { tick(); toast.undo(); setToast(null) }} className="press h-11 px-4 text-[14px] font-semibold text-ice">Undo</button>
              </div>
            </div>
          )}
          <Omnibar entries={entries} input={input} onLog={onLog} onFocus={() => setToast(null)} />
        </div>
        {!keyboard && (
          <nav role="tablist" aria-label="Views" className="relative flex shrink-0 border-t border-line bg-black pb-[env(safe-area-inset-bottom)]">
            <span ref={marker} aria-hidden className="absolute -top-px left-0 h-0.5 w-1/4 bg-fg" style={{ transform: `translateX(${tab * 100}%)` }} />
            {TABS.map(({ label, Icon }, i) => (
              <button key={label} role="tab" aria-selected={i === tab} onClick={() => go(i)}
                className={`press flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[12px] leading-4 ${i === tab ? 'text-fg' : 'text-mute'}`}>
                <Icon size={20} strokeWidth={i === tab ? 2.25 : 1.75} /> {label}
              </button>
            ))}
          </nav>
        )}
      </div>
      {opened && <EntrySheet key={opened.id} entry={opened} today={today} onClose={() => setOpenId(null)} onDelete={() => onDelete(opened)} />}
      {settings && <SettingsSheet targets={targets} count={entries.length} onClose={() => setSettings(false)} />}
    </div>
  )
}
