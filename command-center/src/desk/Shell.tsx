import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { CalendarClock, Dumbbell, Grid3x3, Keyboard, LayoutGrid, NotebookText, Search, Settings2, Smile, Sparkles, Sun, Timer, Utensils, Wifi, WifiOff, type LucideIcon } from 'lucide-react'
import { Countdown } from '../extras/Focus'
import { tick } from '../lib/haptics'
import { useStore } from '../lib/store'
import { longDate, zoned, zoneLabel } from '../lib/time'
import { useNav, type Route } from '../training/ui'
import { useClock, useOnline } from '../ui/hooks'

const ICONS = [Sun, Utensils, CalendarClock, Grid3x3, Dumbbell]
const TOOLS: [string, LucideIcon, Route][] = [
  ['Search', Search, { name: 'search' }], ['Focus timer', Timer, { name: 'focus' }], ['Weekly review', NotebookText, { name: 'review' }], ['Mood and energy', Smile, { name: 'mood' }],
]
export const MOD = /Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl'

function Clock() {
  const now = useClock()
  const online = useOnline()
  const { day, time, sec } = zoned(now)
  const Net = online ? Wifi : WifiOff
  return (
    <div className="px-3 pb-3">
      <time dateTime={new Date(now).toISOString()} className="display block text-[40px] leading-[38px]">{time}<span className="text-[24px] text-hot-text">:{sec}</span></time>
      <p className="text-[13px] text-mute">{longDate(day)}, {zoneLabel(now)}</p>
      <p className={`mt-1 flex items-center gap-1.5 text-[13px] text-mute ${online ? '[@media(max-height:800px)]:hidden' : ''}`}><Net size={13} className={online ? '' : 'text-hot-text'} aria-hidden /> {online ? 'Online' : 'Offline, still works'}</p>
    </div>
  )
}

const item = 'flex h-10 shrink-0 [@media(max-height:800px)]:h-9 w-full items-center gap-3 rounded-[12px] px-3 text-left text-[15px] transition-colors'

export function Shell({ labels, tab, onPick, onSettings, onAssistant, bar, covered, error, pane, children }: {
  labels: string[]; tab: number; onPick: (i: number) => void; onSettings: () => void; onAssistant?: () => void
  /** The input everything is typed into. */
  bar: ReactNode
  covered: boolean; error: string | null; pane: RefObject<HTMLDivElement | null>; children: ReactNode
}) {
  const { name, focus } = useStore()
  const { day } = zoned(useClock())
  const nav = useNav()
  const open = (r: Route) => { tick(); nav.push(r) }
  const first = useRef(true)
  // A page starts at the top, and the keyboard scrolls it at once.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    pane.current?.scrollTo(0, 0)
  }, [tab, pane])
  return (
    <div className="flex min-h-0 min-w-0 flex-1" inert={covered}>
      <aside className="flex w-[224px] shrink-0 flex-col overflow-y-auto border-r border-line bg-[#161617] px-3 pt-5 [@media(max-height:800px)]:pt-3 [scrollbar-width:none]">
        <p className="flex items-center gap-2.5 px-3 pb-5 [@media(max-height:800px)]:pb-3">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><path d="M19.4 6.6A9.2 9.2 0 1 0 19.4 17.4" fill="none" stroke="#ff5500" strokeWidth="4" strokeLinecap="round" /><circle cx="20" cy="12" r="2.4" fill="#ffb27a" /></svg>
          <span className="truncate text-[20px] font-extrabold tracking-tight">{name || 'Comet'}</span>
        </p>
        <nav aria-label="Pages" className="space-y-1">
          {labels.map((label, i) => {
            const Icon = ICONS[i], on = i === tab
            return (
              <button key={label} onClick={() => { tick(); onPick(i) }} aria-current={on ? 'page' : undefined} className={`${item} font-semibold ${on ? 'bg-hot text-black' : 'text-soft hover:bg-line'}`}>
                <Icon size={19} strokeWidth={2.25} aria-hidden /><span className="flex-1">{label}</span><span aria-hidden className={`text-[12px] ${on ? 'text-black/70' : 'text-mute'}`}>{i + 1}</span>
              </button>
            )
          })}
        </nav>
        <div className="mt-5 space-y-1 border-t border-line pt-5 [@media(max-height:800px)]:mt-3 [@media(max-height:800px)]:space-y-0 [@media(max-height:800px)]:pt-3">
          {TOOLS.map(([label, Icon, r]) => (
            <button key={label} onClick={() => open(r)} className={`${item} text-soft hover:bg-line`}>
              <Icon size={18} className="text-mute" aria-hidden /><span className="flex-1">{label}</span>
              {r.name === 'search' && <span aria-hidden className="text-[12px] text-mute">{MOD} K</span>}
              {r.name === 'focus' && focus && <span className="font-semibold text-hot-text"><Countdown f={focus} /></span>}
            </button>
          ))}
          {onAssistant && <button onClick={onAssistant} className={`${item} text-soft hover:bg-line`}><Sparkles size={18} className="text-mute" aria-hidden />Assistant</button>}
        </div>
        <div className="min-h-3 flex-1" />
        <Clock />
        <div className="space-y-1 border-t border-line py-3 [@media(max-height:800px)]:space-y-0 [@media(max-height:800px)]:py-2">
          <button onClick={() => open({ name: 'keys' })} className={`${item} text-soft hover:bg-line`}><Keyboard size={18} className="text-mute" aria-hidden /><span className="flex-1">Shortcuts</span><span aria-hidden className="text-[12px] text-mute">?</span></button>
          <button onClick={onSettings} aria-label="Settings" className={`${item} text-soft hover:bg-line`}><Settings2 size={18} className="text-mute" aria-hidden />Settings</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-20 flex h-[88px] shrink-0 items-center gap-6 pl-[max(28px,(100%-1640px)/2)] pr-[calc(max(28px,(100%-1640px)/2)+12px)]">
          <div className="w-[200px] shrink-0 max-[1100px]:w-[120px]">
            <h1 className="truncate text-[28px] font-extrabold leading-8 tracking-tight">{labels[tab]}</h1>
            {tab === 0 && <p className="truncate text-[14px] text-mute">{longDate(day)}</p>}
          </div>
          <div className="relative mx-auto h-[58px] w-full min-w-0 max-w-[680px]">{bar}</div>
          <div className="flex w-[200px] shrink-0 justify-end max-[1100px]:w-auto">
            {tab === 0 && <button onClick={() => open({ name: 'customize' })} className="press flex h-11 items-center gap-2 whitespace-nowrap rounded-[14px] bg-line px-4 font-semibold"><LayoutGrid size={17} aria-hidden /> Customize</button>}
            {tab === 1 && <button onClick={() => open({ name: 'meals', day })} className="press flex h-11 items-center gap-2 whitespace-nowrap rounded-[14px] bg-line px-4 font-semibold"><Utensils size={17} aria-hidden /> Add meal</button>}
            {tab === 2 && <button onClick={() => open({ name: 'newEvent', day })} className="press flex h-11 items-center gap-2 whitespace-nowrap rounded-[14px] bg-line px-4 font-semibold"><CalendarClock size={17} aria-hidden /> New event</button>}
          </div>
        </header>
        {error && <p role="alert" className="mx-7 mb-2 shrink-0 rounded-[16px] bg-hot px-4 py-3 text-[14px] font-semibold text-black">{error}</p>}
        <main className="relative min-h-0 flex-1"><div ref={pane} key={tab} role="tabpanel" aria-label={labels[tab]} className="desk-pane">{children}</div></main>
      </div>
    </div>
  )
}
