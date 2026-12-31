import { useCallback, useEffect, useRef, useState } from 'react'
import { tick } from './lib/haptics'
import { add, put, remove, useStore } from './lib/store'
import { relDay } from './lib/time'
import type { Draft, Entry } from './lib/types'
import { EntrySheet } from './ui/EntrySheet'
import { useKeyboard, useToday } from './ui/hooks'
import { KIND } from './ui/kit'
import { Omnibar } from './ui/Omnibar'
import { SettingsSheet } from './ui/SettingsSheet'
import { TabBar, type TabBarHandle } from './ui/TabBar'
import { Header } from './ui/Header'
import { Agenda } from './views/Agenda'
import { Execute } from './views/Execute'
import { Fuel } from './views/Fuel'
import { Matrix } from './views/Matrix'

const TABS = [
  { label: 'Today', View: Execute },
  { label: 'Nutrition', View: Fuel },
  { label: 'Agenda', View: Agenda },
  { label: 'Matrix', View: Matrix },
]
const LABELS = TABS.map((t) => t.label)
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
  const bar = useRef<TabBarHandle>(null)
  const jump = useRef<number | null>(null)
  const settle = useRef(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(id)
  }, [toast])

  // Nothing in the app updates while pages move. `tab` changes once they have come to rest.
  const onScroll = () => {
    const el = pager.current!
    const at = el.scrollLeft / el.clientWidth
    // A tap has already sent the lens on its way; its page jump must not cut that short.
    if (jump.current !== null && Math.abs(at - jump.current) < 0.01) return
    jump.current = null
    bar.current?.follow(at)
    clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const now = el.scrollLeft / el.clientWidth
      if (Math.abs(now - Math.round(now)) > 0.01) return
      bar.current?.rest(Math.round(now))
      setTab(Math.round(now))
    }, 140)
  }
  // Pages switch at once, like Apple's own tab bar, while the lens glides over.
  const go = useCallback((i: number) => {
    const el = pager.current!
    if (i === Math.round(el.scrollLeft / el.clientWidth)) {
      el.children[i].scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    clearTimeout(settle.current)
    jump.current = i
    bar.current?.spring(i)
    setTab(i)
    el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' })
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
            <div key={label} role="tabpanel" aria-label={label} aria-hidden={i !== tab}>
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
            <TabBar ref={bar} labels={LABELS} tab={tab} onPick={go} />
          )}
        </div>
      </div>
      {opened && <EntrySheet key={opened.id} entry={opened} today={today} onClose={() => setOpenId(null)} onDelete={() => onDelete(opened)} />}
      {settings && <SettingsSheet targets={targets} name={name} count={entries.length} onClose={() => setSettings(false)} />}
    </div>
  )
}
