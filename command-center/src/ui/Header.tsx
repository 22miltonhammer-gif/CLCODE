import { BatteryCharging, BatteryMedium, Search, Settings2, Sparkles, Timer, Wifi, WifiOff } from 'lucide-react'
import { longDate, zoned, zoneLabel } from '../lib/time'
import { Countdown } from '../extras/Focus'
import { tick } from '../lib/haptics'
import { useStore } from '../lib/store'
import { useNav } from '../training/ui'
import { useBattery, useClock, useOnline } from './hooks'

function Badge() {
  const now = useClock()
  const { day, time, sec } = zoned(now)
  return (
    <time dateTime={new Date(now).toISOString()} className="card flex h-11 shrink-0 flex-col justify-center px-3 text-right">
      <span className="text-[16px] font-bold leading-[18px]">{time}<span className="text-hot-text">:{sec}</span></span>
      <span className="text-[11px] font-medium leading-[14px] text-mute">{longDate(day)}, {zoneLabel(now)}</span>
    </time>
  )
}

function Link() {
  const online = useOnline()
  const battery = useBattery()
  const Net = online ? Wifi : WifiOff
  const Bat = battery?.charging ? BatteryCharging : BatteryMedium
  return (
    <div className="flex items-center gap-1 text-[12px] leading-4 text-mute">
      <Net size={13} className={`shrink-0 ${online ? 'text-mute' : 'text-hot-text'}`} aria-hidden /> {online ? 'Online' : 'Offline'}
      {battery && <><Bat size={13} className="ml-1 shrink-0" aria-hidden /> {Math.round(battery.level * 100)}%</>}
    </div>
  )
}

export function Header({ name, onAssistant, onSettings }: { name: string; onAssistant?: () => void; onSettings: () => void }) {
  const { focus } = useStore()
  const nav = useNav()
  return (
    <header className="flex shrink-0 items-center gap-2 px-4 pb-2.5 pt-1">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[24px] font-extrabold leading-7 tracking-tight">{name || 'Comet'}</h1>
        {focus
          ? <button onClick={() => { tick(); nav.push({ name: 'focus' }) }} aria-label="Focus timer. Open" className="press relative -my-1 flex h-6 items-center gap-1 rounded-full bg-hot px-2 text-[13px] font-bold text-black after:absolute after:-inset-2.5"><Timer size={13} strokeWidth={2.75} aria-hidden /> <Countdown f={focus} /></button>
          : <Link />}
      </div>
      <Badge />
      {!onAssistant && <button onClick={() => { tick(); nav.push({ name: 'search' }) }} aria-label="Search" className="press card grid size-11 shrink-0 place-items-center max-[359px]:hidden">
        <Search size={19} />
      </button>}
      {onAssistant && <button onClick={onAssistant} aria-label="Assistant" className="press card grid size-11 shrink-0 place-items-center text-hot-text">
        <Sparkles size={19} />
      </button>}
      <button onClick={onSettings} aria-label="Settings" className="press card grid size-11 shrink-0 place-items-center">
        <Settings2 size={19} />
      </button>
    </header>
  )
}
