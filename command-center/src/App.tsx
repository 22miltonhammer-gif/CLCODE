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
import { Header } from './ui/Header'
import { Agenda } from './views/Agenda'
import { Execute } from './views/Execute'
import { Fuel } from './views/Fuel'
import { Matrix } from './views/Matrix'

const TABS = [
  { label: 'Today', Icon: ListTodo, View: Execute },
  { label: 'Nutrition', Icon: Utensils, View: Fuel },
  { label: 'Agenda', Icon: CalendarDays, View: Agenda },
  { label: 'Matrix', Icon: ChartNoAxesColumn, View: Matrix },
]
type Toast = { id: number; text: string; undo: () => void }

export function App() {
  const { ready, entries, targets, name, error } = useStore()
  const today = useToday()
  const keyboard = useKeyboard()
  const [tab, setTab] = useState(0)
  const [text, setText] = useState('')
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
    if (marker.current) {
      // The lens stretches between tabs like a droplet and settles round on arrival.
      const pull = Math.abs(at - Math.round(at)) * 2
      marker.current.style.transform = `translateX(${at * 100}%)`
      ;(marker.current.firstElementChild as HTMLElement).style.transform = pull > 0.01 ? `scale(${1 + pull * 0.22}, ${1 - pull * 0.12})` : ''
    }
    setTab(Math.max(0, Math.min(TABS.length - 1, Math.round(at))))
  }
  const go = useCallback((i: number) => {
    const el = pager.current!
    if (i === Math.round(el.scrollLeft / el.clientWidth)) el.children[i].scrollTo({ top: 0, behavior: 'smooth' })
    else el.scrollTo({ left: i * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [])
  const onType = useCallback((t: string) => { setText(t); input.current?.focus() }, [])

  const onLog = useCallback((draft: Draft) => {
    const entry = add(draft)
    setLatest(entry.id)
    const when = entry.day === today ? '' : ` for ${relDay(entry.day, today).replace(/^[TY]/, (c) => c.toLowerCase())}`
    setToast({ id: Date.now(), text: `${KIND[entry.kind].label} logged${when}`, undo: () => remove(entry.id) })
  }, [today])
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
          <Header name={name} onSettings={() => { tick(); setSettings(true) }} />
        )}
        {error && <p role="alert" className="mx-4 mb-2 shrink-0 rounded-[16px] bg-hot px-4 py-3 text-[14px] font-semibold text-black">{error}</p>}
        <main ref={pager} onScroll={onScroll} className="pager min-h-0 flex-1">
          {TABS.map(({ label, View }, i) => (
            <div key={label} role="tabpanel" aria-label={label} inert={i !== tab}>
              <View entries={entries} targets={targets} today={today} latest={latest} onOpen={onOpen} onDelete={onDelete}
                onLog={onLog} onType={onType} onTab={go} />
            </div>
          ))}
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
            <Omnibar entries={entries} input={input} text={text} setText={setText} onLog={onLog} onFocus={() => setToast(null)} />
          </div>
          {!keyboard && (
            <nav role="tablist" aria-label="Views" className="glass relative mx-3 mt-2 flex rounded-full p-1">
              <span ref={marker} aria-hidden className="absolute inset-y-1 left-1 w-[calc((100%-8px)/4)]" style={{ transform: `translateX(${tab * 100}%)` }}>
                <span className="lens block h-full rounded-full" />
              </span>
              {TABS.map(({ label, Icon }, i) => (
                <button key={label} role="tab" aria-selected={i === tab} onClick={() => { tick(); go(i) }}
                  className={`press relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold leading-4 ${i === tab ? 'text-black' : 'text-fg'}`}>
                  <Icon size={21} strokeWidth={i === tab ? 2.5 : 2} /> {label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>
      {opened && <EntrySheet key={opened.id} entry={opened} today={today} onClose={() => setOpenId(null)} onDelete={() => onDelete(opened)} />}
      {settings && <SettingsSheet targets={targets} name={name} count={entries.length} onClose={() => setSettings(false)} />}
    </div>
  )
}
