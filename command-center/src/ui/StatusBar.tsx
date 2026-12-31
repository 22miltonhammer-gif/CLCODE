import { memo } from 'react'
import { BatteryCharging, BatteryMedium, Settings2, Wifi, WifiOff } from 'lucide-react'
import { addDays, diffDays, longDate, YEAR, zoned, zoneLabel, type Day } from '../lib/time'
import { queue, statsFor, streaks } from '../lib/stats'
import type { Entry, Targets } from '../lib/types'
import { useBattery, useClock, useOnline } from './hooks'

function Clock() {
  const now = useClock()
  const { day, time, sec } = zoned(now)
  return (
    <div>
      <time className="num block text-[25px] font-semibold leading-7" dateTime={new Date(now).toISOString()}>
        {time}<span className="text-mute">:{sec}</span>
        <span className="ml-1.5 text-[11px] font-normal tracking-normal text-mute">{zoneLabel(now)}</span>
      </time>
      <div className="mt-0.5 text-[13px] leading-4 text-soft">{longDate(day)}</div>
    </div>
  )
}

function Link() {
  const online = useOnline()
  const battery = useBattery()
  const Net = online ? Wifi : WifiOff
  const Bat = battery?.charging ? BatteryCharging : BatteryMedium
  return (
    <div className="space-y-0.5 text-right text-[12px] leading-4 text-mute">
      <div className="flex items-center justify-end gap-1">
        <Net size={13} className={online ? 'text-emerald' : 'text-amber'} aria-hidden />
        {online ? 'Online' : 'Offline'}
      </div>
      {battery ? (
        <div className="flex items-center justify-end gap-1">
          <Bat size={13} className={battery.level < 0.2 && !battery.charging ? 'text-amber' : 'text-emerald'} aria-hidden />
          <span className="num text-[11px]">{Math.round(battery.level * 100)}%</span>
        </div>
      ) : <div>Saved on device</div>}
    </div>
  )
}

const arc = (r: number, share: number) => {
  const len = 2 * Math.PI * r
  return { r, strokeDasharray: len, strokeDashoffset: len * (1 - Math.min(1, share)) }
}

function Rings({ protein, tasks }: { protein: number; tasks: number }) {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" fill="none" strokeWidth="4" className="-rotate-90" aria-hidden>
      <circle cx="20" cy="20" r="17" className="stroke-emerald/20" />
      <circle cx="20" cy="20" r="11" className="stroke-ice/20" />
      <circle cx="20" cy="20" {...arc(17, protein)} className="stroke-emerald transition-[stroke-dashoffset] duration-500" />
      <circle cx="20" cy="20" {...arc(11, tasks)} className="stroke-ice transition-[stroke-dashoffset] duration-500" />
    </svg>
  )
}

/** The whole year at one point per day. Logged days stand up; the needle is today. */
const Ruler = memo(function Ruler({ entries, today }: { entries: Entry[]; today: Day }) {
  const jan1 = `${YEAR}-01-01`
  const index = diffDays(today, jan1)
  let rest = '', months = '', logged = '', count = 0
  for (let i = 0; i < 365; i++) {
    const day = addDays(jan1, i)
    const x = i + 0.5
    if (day <= today && statsFor(entries, day).any) { logged += `M${x} 18V6`; count++ }
    else if (day.endsWith('-01')) months += `M${x} 18V9`
    else if (i % 2 === 0) rest += `M${x} 18V15`
  }
  const caption = index < 0 ? `${YEAR} starts in ${-index} ${index === -1 ? 'day' : 'days'}`
    : index > 364 ? `${YEAR} complete` : `Day ${index + 1} of 365`
  return (
    <div className="px-3 pb-1.5">
      <svg viewBox="0 0 365 19" className="block w-full" role="img" aria-label={`${caption}, ${count} days logged`}>
        <path d={rest} stroke="#3a3f47" strokeWidth=".8" />
        <path d={months} stroke="#878e99" strokeWidth="1" />
        <path d={logged} stroke="#1fd28a" strokeWidth="1" />
        {index < 365 && <path d={`M${Math.max(0, index) + 0.5} 19V0`} stroke="#ffb020" strokeWidth="2" />}
      </svg>
      <div className="mt-0.5 flex justify-between text-[12px] leading-4 text-mute">
        <span>{caption}</span>
        <span>{count} logged, {streaks(entries, today).current} day streak</span>
      </div>
    </div>
  )
})

export function StatusBar({ entries, targets, today, onRing, onSettings }: {
  entries: Entry[]; targets: Targets; today: Day; onRing: () => void; onSettings: () => void
}) {
  const protein = statsFor(entries, today).macros.p
  const { open, done } = queue(entries, today)
  const total = open.length + done.length
  return (
    <header className="shrink-0 border-b border-line">
      <div className="flex items-center gap-1 pb-1 pl-3 pr-1 pt-1">
        <Clock />
        <div className="ml-auto pr-1"><Link /></div>
        <button onClick={onRing} className="press grid size-12 place-items-center"
          aria-label={`Protein ${Math.round(protein)} of ${targets.p} grams, tasks ${done.length} of ${total}. Open nutrition`}>
          <Rings protein={protein / targets.p} tasks={total ? done.length / total : 0} />
        </button>
        <button onClick={onSettings} aria-label="Settings" className="press grid size-11 place-items-center text-soft">
          <Settings2 size={20} />
        </button>
      </div>
      <Ruler entries={entries} today={today} />
    </header>
  )
}
