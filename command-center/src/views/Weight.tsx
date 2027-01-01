import { useState } from 'react'
import { Target } from 'lucide-react'
import { tick } from '../lib/haptics'
import { metricValue } from '../lib/parse'
import { series } from '../lib/stats'
import { add, setTargets, setWeightGoal, useStore } from '../lib/store'
import { addDays, diffDays, relDay, shortDate, zoned, type Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { adviceOf, dateLabel as date, FOOD_DAYS, LIMITS, PACES, outlook, progressOf, weightTrend, WINDOW } from '../lib/weight'
import { Button, Chips, Danger, Screen, Stepper, Title, useDay, useNav } from '../training/ui'
import { Line } from '../ui/Charts'
import { Empty, Section } from '../ui/kit'

const kg = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString('en-GB')} kg`

const Track = ({ share }: { share: number }) => (
  <div className="h-2.5 overflow-hidden rounded-full bg-fill"><div className="ember h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${share * 100}%` }} /></div>
)

/** The weight part of the Nutrition page. */
export function WeightSection({ entries, today }: { entries: Entry[]; today: Day }) {
  const { weightGoal: goal } = useStore()
  const nav = useNav()
  const weights = series(entries, 'weight').filter((w) => diffDays(today, w.day) < 60)
  const change = weights.length > 1 ? weights.at(-1)!.value - weights[0].value : 0
  const p = goal && progressOf(goal, entries, today)
  const open = () => { tick(); nav.push({ name: 'weightGoal' }) }
  return (
    <Section title="Weight" aside={weights.length > 1 &&
      `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change).toFixed(1)} kg since ${relDay(weights[0].day, today)}`}>
      {goal && p ? (
        <button onClick={open} className="press card mb-2.5 block w-full p-4 text-left">
          <span className="flex items-baseline justify-between gap-3"><b className="text-[17px]">{p.reached ? `${kg(goal.target)} reached` : `${kg(p.left)} to go`}</b><span className="text-[13px] text-mute">Goal {kg(goal.target)}</span></span>
          <span className="my-2.5 block"><Track share={p.share} /></span>
          <span className="text-[13px] text-mute">{outlook(p, today)}</span>
        </button>
      ) : <Button kind="plain" className="mb-2.5 w-full" onClick={() => nav.push({ name: 'weightGoal' })}><Target size={18} /> Set a weight goal</Button>}
      {weights.length
        ? <div className="card p-3"><Line name="Weight" format={(v) => metricValue('weight', v)}
            points={weights.map((w) => ({ label: relDay(w.day, today), value: w.value }))} /></div>
        : <Empty>No weigh-ins in the last 60 days. Type “weight 78.2kg” to start the trend.</Empty>}
    </Section>
  )
}

/** Weigh-ins as dots, the trend as a line, the goal dashed. */
function Chart({ entries, today, target }: { entries: Entry[]; today: Day; target: number }) {
  const all = series(entries, 'weight')
  const list = all.filter((w) => diffDays(today, w.day) < 90)
  const trend = weightTrend(entries, today)
  if (!list.length) return null
  const from = list[0].day < addDays(today, -WINDOW) ? list[0].day : addDays(today, -WINDOW)
  const at = (d: Day) => trend!.now + (diffDays(d, today) / 7) * trend!.perWeek
  const values = [...list.map((w) => w.value), target]
  const low = Math.min(...values), high = Math.max(...values), H = 150, W = 332
  const y = (v: number) => 12 + (1 - (v - low) / (high - low || 1)) * (H - 24)
  const x = (d: Day) => 6 + (diffDays(d, from) / (diffDays(today, from) || 1)) * (W - 12)
  const start = list.find((w) => w.day > addDays(today, -WINDOW))?.day
  return (
    <div className="card mt-2.5 p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Weight since ${shortDate(list[0].day)}, from ${kg(list[0].value)} to ${kg(list.at(-1)!.value)}. Goal ${kg(target)}`}>
        <path d={`M0 ${y(target)}H${W}`} stroke="#98989f" strokeWidth="1.5" strokeDasharray="5 5" />
        {list.map((w) => <circle key={w.id} cx={x(w.day)} cy={y(w.value)} r="3.5" fill="#6e6e73" />)}
        {trend && start && <path d={`M${x(start)} ${y(at(start))}L${x(today)} ${y(trend.now)}`} stroke="#ff5500" strokeWidth="3.5" strokeLinecap="round" />}
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] leading-4 text-mute">
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#6e6e73]" /> Weigh-ins since {shortDate(list[0].day)}</span>
        {trend && <span className="flex items-center gap-1.5"><i className="h-1 w-4 rounded-full bg-hot" /> Trend</span>}
        <span className="flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed border-mute" /> {kg(target)}</span>
      </p>
    </div>
  )
}

export function WeightGoalPage() {
  const { weightGoal: goal } = useStore()
  const [editing, setEditing] = useState(!goal)
  return editing || !goal ? <Edit onDone={() => setEditing(false)} /> : <Overview onEdit={() => setEditing(true)} />
}

function Edit({ onDone }: { onDone: () => void }) {
  const { weightGoal: goal } = useStore()
  const { entries, today } = useDay()
  const nav = useNav()
  const last = series(entries, 'weight').at(-1)?.value
  const [now, setNow] = useState(last ?? 75)
  const [target, setTarget] = useState(goal?.target ?? Math.round(last ?? 75))
  const [pace, setPace] = useState<number>(goal?.pace ?? 0.5)
  const diff = Math.round((target - now) * 10) / 10
  const weeks = Math.ceil(Math.abs(diff) / pace)
  const save = () => {
    if (last !== now) add({ kind: 'metric', metric: 'weight', value: now, text: `weight ${now}kg`, day: today, time: zoned(Date.now()).time })
    // Only the pace changed: what was reached so far still counts.
    setWeightGoal(goal && goal.target === target ? { ...goal, pace } : { target, start: now, from: today, pace })
    onDone()
  }
  return (
    <Screen title="Weight goal" onBack={goal ? onDone : nav.pop} footer={<Button className="w-full" disabled={Math.abs(diff) < 0.1} onClick={save}>Save goal</Button>}>
      <Title aside={last ? 'Your last weigh-in' : undefined}>Your weight now</Title>
      <div className="card p-3"><Stepper label="Weight now" value={now} min={LIMITS.min} max={LIMITS.max} step={0.5} unit="kg" onChange={setNow} /></div>
      <Title>Your goal</Title>
      <div className="card p-3"><Stepper label="Goal weight" value={target} min={LIMITS.min} max={LIMITS.max} step={0.5} unit="kg" onChange={setTarget} /></div>
      <Title>Pace</Title>
      <Chips name="Pace" options={PACES.map((x) => [String(x), `${x} kg a week`] as const)} value={[String(pace)]} onChange={(x) => setPace(+x)} />
      <p className="pt-3 text-[14px] text-soft">{Math.abs(diff) < 0.1 ? 'Choose a goal that differs from your weight now.' : `${kg(Math.abs(diff))} to ${diff < 0 ? 'lose' : 'gain'}. At this pace that takes about ${weeks} ${weeks === 1 ? 'week' : 'weeks'}, until ${date(addDays(today, weeks * 7), today)}.`}</p>
      <p className="pt-2 text-[13px] text-mute">A slower pace is easier to keep. If you’re unsure which weight is healthy for you, or have a health condition, ask a doctor first.</p>
      {goal && <Danger solid className="mt-8 w-full" sure="Tap again to remove" onClick={() => { nav.pop(); setWeightGoal(null) }}>Remove goal</Danger>}
    </Screen>
  )
}

function Overview({ onEdit }: { onEdit: () => void }) {
  const { weightGoal, targets } = useStore()
  const { entries, today } = useDay()
  const goal = weightGoal!
  const p = progressOf(goal, entries, today)
  const a = adviceOf(goal, entries, today)
  const t = p.trend
  return (
    <Screen title="Weight goal" footer={<Button kind="plain" className="w-full" onClick={onEdit}>Change goal</Button>}>
      <section className="card p-4">
        <p className="text-[14px] text-mute"><span className="display mr-1.5 text-[56px] leading-[54px] text-fg">{p.reached ? kg(p.current) : (Math.round(p.left * 10) / 10).toLocaleString('en-GB')}</span>{p.reached ? 'goal reached' : 'kg to go'}</p>
        <div className="mt-3"><Track share={p.share} /></div>
        <p className="mt-1.5 flex justify-between text-[13px] text-mute"><span>{kg(goal.start)} on {date(goal.from, today)}</span><span>{kg(goal.target)}</span></p>
      </section>
      <Chart entries={entries} today={today} target={goal.target} />
      <Title>When you’ll get there</Title>
      <section className="card p-4">
        <p className="text-[17px] font-bold">{outlook(p, today)}</p>
        <p className="mt-1 text-[14px] text-mute">
          {t ? `In the last 4 weeks you ${Math.abs(t.perWeek) < 0.05 ? 'stayed about the same' : `${t.perWeek < 0 ? 'lost' : 'gained'} about ${kg(Math.round(Math.abs(t.perWeek) * 100) / 100 < 0.1 ? 0.1 : Math.abs(t.perWeek))} a week`}.`
            : 'Weigh yourself at least 4 times over 10 days or more, and Comet can estimate a date.'}
          {!p.reached && ` At your pace of ${goal.pace} kg a week it would be ${date(p.planned, today)}.`}
        </p>
      </section>
      <Title>Calories</Title>
      {'missing' in a ? (
        <Empty>{a.missing === 'weight' ? 'Once there’s a weight trend, Comet can work out a calorie target from what you eat.' : `Log what you eat on ${FOOD_DAYS} full days within 4 weeks, and Comet can work out a calorie target. You have ${a.days}.`}</Empty>
      ) : (
        <section className="card p-4">
          <p className="text-[14px] text-mute"><span className="display mr-1.5 text-[40px] leading-10 text-fg">{a.kcal.toLocaleString('en-GB')}</span>kcal a day, an estimate</p>
          <p className="mt-1 text-[14px] text-mute">About {a.holds.toLocaleString('en-GB')} kcal keeps your weight steady, going by {a.days} days of food and your weigh-ins. Meals you didn’t log make this too low.
            {a.floor && ' Comet doesn’t suggest less than 1,500. Choose a slower pace instead.'}</p>
          {targets.kcal === a.kcal ? <p className="pt-3 text-[14px] font-semibold">This is your calorie target now.</p>
            : <Button kind="plain" className="mt-3 w-full" onClick={() => setTargets({ ...targets, kcal: a.kcal })}>Use as target instead of {targets.kcal.toLocaleString('en-GB')}</Button>}
        </section>
      )}
    </Screen>
  )
}
