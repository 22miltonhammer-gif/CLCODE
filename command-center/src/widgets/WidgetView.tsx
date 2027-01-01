import type { ReactNode } from 'react'
import { Activity, Apple, CalendarClock, CheckCheck, Droplet, Dumbbell, Flame, Footprints, HeartPulse, Play, Repeat, Scale, Smile, Target, Timer, Trophy, Zap, type LucideIcon } from 'lucide-react'
import { HabitList } from '../habits/Habits'
import { tick } from '../lib/haptics'
import { upcoming } from '../lib/repeat'
import { useStore } from '../lib/store'
import { stampOf } from '../lib/parse'
import { statsFor } from '../lib/stats'
import { addDays, relDay } from '../lib/time'
import type { Event } from '../lib/types'
import { BodyMap } from '../training/BodyMap'
import { setShade } from '../training/Body'
import { useNextWorkout } from '../training/Home'
import { weeklySets } from '../training/stats'
import { MUSCLE_IDS, MUSCLES } from '../training/types'
import { aboutWorkout, useNav, useTraining, workoutMuscles } from '../training/ui'
import { useStart } from '../training/Workouts'
import { Card, Ring } from '../ui/kit'
import { DailyGoals, Water } from '../views/Bento'
import { Log, Tasks } from '../views/Lists'
import { FocusCard } from '../extras/Focus'
import { MoodCard } from '../extras/Mood'
import { ReviewCard } from '../extras/Review'
import type { ViewProps } from '../views/shared'
import { BLOCKS, def, type StatId, type Widget } from './model'
import { Summary } from './Summary'
import { valueOf, type Data, type Point, type Value } from './values'

const ICONS: Partial<Record<StatId, LucideIcon>> = {
  water: Droplet, strongest: Trophy, record: Trophy, mostTrained: Flame, weekStreak: Flame, dayStreak: Flame, weight: Scale, steps: Footprints, rhr: HeartPulse, hrv: HeartPulse, bodyfat: Scale, tasks: CheckCheck, weightGoal: Target, habitStreak: Repeat, habitDays: Repeat, muscleScore: Activity, mood: Smile, energy: Zap, focus: Timer,
}
const iconOf = (s: StatId) => ICONS[s] ?? (def(s).group === 'Food' ? Apple : Dumbbell)
const ago = (p: Point[]) => p.map((x) => `${x.label}: ${Math.round(x.value * 10) / 10}`).join('; ')

/** Small charts without a readout: the number above them says what the last one is. */
function Mini({ v }: { v: Value }) {
  const points = v.points ?? []
  const values = points.map((p) => p.value)
  if (!values.some((x) => x > 0)) return <div className="mt-auto h-[3px] rounded-full bg-line" aria-hidden />
  const top = Math.max(...values), low = Math.min(...values)
  if (!v.line) return (
    <div className="mt-auto flex h-[58px] items-end gap-1 pt-3" role="img" aria-label={ago(points)}>
      {values.map((x, i) => (
        <i key={i} className={`min-w-0 flex-1 rounded-[4px] ${!x ? 'bg-line' : i === values.length - 1 ? 'bg-hot' : 'bg-[var(--bar,#6e6e73)]'}`} style={{ height: x ? `${Math.max(8, (x / top) * 100)}%` : 4 }} />
      ))}
    </div>
  )
  const x = (i: number) => (values.length === 1 ? 97 : 3 + (i / (values.length - 1)) * 94)
  const y = (n: number) => (top === low ? 50 : 10 + (1 - (n - low) / (top - low)) * 80)
  return (
    <div className="relative mt-auto h-[58px] pt-3" role="img" aria-label={ago(points)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible text-hot" aria-hidden>
        <path d={`M${x(0)} 100${values.map((n, i) => `L${x(i)} ${y(n)}`).join('')}V100Z`} fill="currentColor" opacity=".14" />
        <polyline points={values.map((n, i) => `${x(i)},${y(n)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        {/* A line without length draws a round dot that isn't stretched. */}
        <path d={`M${x(values.length - 1)} ${y(values.at(-1)!)}h.01`} stroke="currentColor" strokeWidth="9" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      </svg>
    </div>
  )
}

function StatBody({ w, v }: { w: Widget; v: Value }) {
  if (v.value === undefined) return <p className="flex flex-1 flex-col justify-center py-4 text-[14px] leading-[18px] text-mute"><b className="text-[17px] leading-6 text-fg">{v.note?.startsWith('Type') ? 'Nothing logged' : v.note?.startsWith('Tap') ? 'Not set up yet' : 'Not enough data'}</b>{v.note ?? 'Log a workout to fill this in'}</p>
  const share = v.goal ? v.value / v.goal : 0
  if (w.look === 'ring') return (
    <div className="mt-2 grid flex-1 place-items-center">
      <Ring share={share} size={106} width={11}>
        <div className={`display leading-8 ${v.text.length > 5 ? 'text-[24px]' : 'text-[34px]'}`}>{v.text}</div>
        <div className="text-[12px] leading-4 text-mute">of {v.goal!.toLocaleString('en-GB')}{v.unit.length < 5 && v.goal! < 1000 && ` ${v.unit}`}</div>
      </Ring>
    </div>
  )
  const words = /^[A-Za-z]/.test(v.text)
  const unit = v.goal && v.ownGoal && w.look !== 'number' ? `of ${v.goal.toLocaleString('en-GB')} ${v.goal === 1 ? v.unit : def(w.stat!).unit}` : v.unit
  return (
    <div className="flex flex-1 flex-col">
      <p className={`mt-1 text-[13px] leading-4 text-mute ${w.look === 'number' ? 'my-auto py-3' : ''}`}>
        <span className={`display text-fg ${words || v.text.length > 7 ? 'block pb-1 text-[28px] leading-[28px]' : w.look === 'number' ? 'mr-1 text-[52px] leading-[50px]' : 'mr-1 text-[40px] leading-10'}`}>{v.text}</span>
        {unit}{v.note && <span className="block pt-0.5">{v.note}</span>}
      </p>
      {w.look === 'chart' && <Mini v={v} />}
      {w.look === 'bar' && (
        <div className="mt-auto pb-1 pt-4">
          <div className="h-2.5 overflow-hidden rounded-full bg-fill"><div className="h-full rounded-full bg-hot transition-[width] duration-700 ease-out" style={{ width: `${Math.min(1, share) * 100}%` }} /></div>
          <p className="pt-1 text-[12px] leading-4 text-mute">{Math.round(share * 100)}%{!v.ownGoal && ` of ${v.goal!.toLocaleString('en-GB')}`}</p>
        </div>
      )}
    </div>
  )
}

function Stat({ w, data, onTab }: { w: Widget; data: Data; onTab: (i: number) => void }) {
  const nav = useNav()
  const v = valueOf(w, data)
  return (
    <button className="press block h-full w-full text-left" aria-label={`${v.title}${v.aside ? `, ${v.aside.toLowerCase()}` : ''}: ${v.value === undefined ? 'not enough data' : `${v.text} ${v.unit}${v.goal && v.ownGoal ? `, goal ${v.goal}` : ''}`}. Open`}
      onClick={() => { tick(); if ('tab' in v.go) onTab(v.go.tab); else nav.push(v.go.route) }}>
      <Card title={v.title} Icon={iconOf(w.stat!)} className="flex h-full min-h-[156px] flex-col">
        {v.aside && <p className="pl-5 text-[12px] leading-4 text-mute">{v.aside}</p>}
        <StatBody w={w} v={v} />
      </Card>
    </button>
  )
}

function Upcoming({ w, entries, today, onOpen, onType }: ViewProps & { w: Widget }) {
  const now = Date.now()
  const events = entries.filter((e): e is Event => e.kind === 'event')
  const ahead = (e: { day: string; time?: string }) => e.day > today || !e.time || stampOf(e) >= now
  // A repeating event that was earlier today shows its next date instead.
  const list = events.flatMap((e) => upcoming([e], today, today).flatMap((x) => (ahead(x) ? [x] : x.repeat ? upcoming([e], addDays(today, 1), today) : [])))
    .sort((a, b) => stampOf(a) - stampOf(b)).slice(0, w.size === 'small' ? 2 : 4)
  return (
    <Card title={BLOCKS.upcoming} Icon={CalendarClock} className="h-full min-h-[156px]">
      <ul className="mt-1">
        {list.map((e) => (
          <li key={e.id} className="border-t border-line first:border-0">
            <button onClick={() => onOpen(e)} className="press-row min-h-[52px] w-full py-1.5 text-left">
              <span className="line-clamp-2 font-semibold leading-[18px]">{e.title}</span>
              <span className="block text-[13px] leading-[17px] text-mute">{relDay(e.day, today)}{e.time && ` ${e.time}`}</span>
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <button onClick={() => onType('event ')} className="press min-h-[100px] w-full text-left text-[14px] leading-[18px] text-mute"><b className="block text-[17px] leading-6 text-fg">Nothing planned</b>Tap to add an event</button>}
    </Card>
  )
}

function MacroBars({ entries, targets, today, onTab }: ViewProps) {
  const m = statsFor(entries, today).macros
  const rows = [['Calories', m.kcal, targets.kcal, 'kcal'], ['Protein', m.p, targets.p, 'g'], ['Carbs', m.c, targets.c, 'g'], ['Fat', m.f, targets.f, 'g']] as const
  return (
    <button className="press block w-full text-left" onClick={() => { tick(); onTab(1) }}>
      <Card title={BLOCKS.macros} Icon={Apple} aside="Today">
        {rows.map(([label, v, goal, unit]) => (
          <div key={label} className="mt-2.5">
            <p className="flex items-baseline justify-between text-[14px]"><span className="font-semibold">{label}</span><span className="text-[13px] text-mute"><b className="text-fg">{Math.round(v).toLocaleString('en-GB')}</b> of {goal.toLocaleString('en-GB')} {unit}</span></p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-fill"><div className="h-full rounded-full bg-hot transition-[width] duration-700 ease-out" style={{ width: `${Math.min(1, v / goal) * 100}%` }} /></div>
          </div>
        ))}
      </Card>
    </button>
  )
}

function NextWorkout() {
  const { find } = useTraining()
  const nav = useNav()
  const start = useStart()
  const { active, plan, workout, doneToday } = useNextWorkout()
  if (!active && !workout) return <Card title={BLOCKS.workout} Icon={Dumbbell}><p className="py-3 text-mute">No ready workout fits. Choose one in Training.</p></Card>
  const go = () => { tick(12); if (active) nav.push({ name: 'player' }); else start(workout!, workout === plan) }
  return (
    <Card title={BLOCKS.workout} Icon={Dumbbell} aside={active ? 'In progress' : doneToday ? 'Trained today' : plan ? 'Your plan' : 'Picked for you'}>
      <div className="mt-2 flex items-center gap-3">
        <button className="press min-h-11 min-w-0 flex-1 text-left" onClick={() => { tick(); nav.push(active ? { name: 'player' } : { name: 'workout', workout: workout!, from: workout === plan ? 'plan' : undefined }) }}>
          <span className="display block text-[28px] uppercase leading-[28px]">{active ? active.title : workout!.name}</span>
          <span className="mt-1 block text-[13px] leading-[17px] text-mute">{active ? 'Every set is saved' : <>{aboutWorkout(workout!, find)}<br />{workoutMuscles(workout!, find)}</>}</span>
        </button>
        <button onClick={go} className="press flex h-14 shrink-0 items-center gap-1.5 rounded-[14px] bg-hot px-4 text-[17px] font-bold text-[var(--on-hot,#000)]"><Play size={18} fill="currentColor" aria-hidden /> {active ? 'Resume' : 'Start'}</button>
      </div>
    </Card>
  )
}

function TopMuscles({ today }: ViewProps) {
  const { t } = useTraining()
  const nav = useNav()
  const sets = weeklySets(t, today, '7 days')
  const list = MUSCLE_IDS.filter((m) => sets[m] > 0).sort((a, b) => sets[b] - sets[a]).slice(0, 5)
  return (
    <button className="press block w-full text-left" onClick={() => { tick(); nav.push({ name: 'body' }) }}>
      <Card title={BLOCKS.muscles} Icon={Flame} aside="Sets, 7 days">
        {list.map((m) => (
          <p key={m} className="mt-2 flex items-center gap-3 text-[14px] leading-[18px]">
            <span className="w-[116px] shrink-0 font-semibold">{MUSCLES[m]}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-fill"><i className="block h-full rounded-full bg-hot" style={{ width: `${(sets[m] / sets[list[0]]) * 100}%` }} /></span>
            <span className="display w-8 text-right text-[20px]">{sets[m]}</span>
          </p>
        ))}
        {!list.length && <p className="py-4 text-[14px] text-mute">No sets in the last 7 days. Finish a workout to fill this in.</p>}
      </Card>
    </button>
  )
}

function Body({ today, w }: ViewProps & { w: Widget }) {
  const { t } = useTraining()
  const nav = useNav()
  const sets = weeklySets(t, today, '7 days')
  return (
    <button className="press block h-full w-full text-left" aria-label="Body map, last 7 days. Open" onClick={() => { tick(); nav.push({ name: 'body' }) }}>
      <Card title={BLOCKS.body} Icon={Activity} aside={w.size === 'wide' && '7 days'} className="h-full min-h-[156px]">
        <div className={`mx-auto mt-2 ${w.size === 'wide' ? 'max-w-[210px]' : 'max-w-[150px]'}`}><BodyMap shade={(m) => setShade(sets[m])} /></div>
      </Card>
    </button>
  )
}

function block(w: Widget, props: ViewProps): ReactNode {
  switch (w.type) {
    case 'summary': return <Summary {...props} />
    case 'goals': return <DailyGoals {...props} />
    case 'water': return <Water {...props} />
    case 'tasks': return <Tasks {...props} />
    case 'log': return <Log {...props} />
    case 'habits': return <HabitList {...props} />
    case 'upcoming': return <Upcoming w={w} {...props} />
    case 'macros': return <MacroBars {...props} />
    case 'workout': return <NextWorkout />
    case 'muscles': return <TopMuscles {...props} />
    case 'body': return <Body w={w} {...props} />
    case 'mood': return <MoodCard {...props} />
    case 'focus': return <FocusCard {...props} />
    case 'review': return <ReviewCard {...props} />
    case 'stat': return null
  }
}
/** One widget, filling the space it is given. */
export function WidgetView({ w, props }: { w: Widget; props: ViewProps }) {
  const { t } = useTraining()
  const { habits, weightGoal, rest } = useStore()
  const { entries, targets, today, onTab } = props
  return <div className={`widget h-full ${w.tone ? `tone-${w.tone}` : ''}`}>{w.type === 'stat' ? <Stat w={w} data={{ entries, targets, today, t, habits, weightGoal, rest }} onTab={onTab} /> : block(w, props)}</div>
}
export const span = (w: Pick<Widget, 'size'>) => `min-w-0 ${w.size === 'wide' ? 'col-span-2' : ''}`
