import { useState } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { Bars, Line } from '../ui/Charts'
import { Card, Empty, Segmented } from '../ui/kit'
import { addDays, relDay, shortDate, startOfWeek } from '../lib/time'
import { BodyMap, Swatch, type Shade } from './BodyMap'
import { ExerciseChart } from './Library'
import { bodyWeight } from './day'
import { DEFAULT_WEIGHT, NEEDED, PERIODS, records, rowsOf, setLabel, strength, suggest, weeklySets, type Period } from './stats'
import { available, fits, MUSCLE_IDS, MUSCLES, type Exercise, type Muscle, type Workout } from './types'
import { aboutWorkout, Button, Chips, pairs, Row, same, Screen, Title, useDay, useNav, useTraining, workoutMuscles } from './ui'
import { weeks } from '../lib/stats'
import { fill, READY } from './workouts'

const SETS = ['None', 'Under 4', '4 to 9', '10 or more']
const SCORES = ['Not enough data', 'Under 35', '35 to 64', '65 or more']
export const setShade = (n: number): Shade => ({ level: n <= 0 ? 0 : n < 4 ? 1 : n < 10 ? 2 : 3, label: `${n} sets` })
const scoreShade = (n?: number): Shade => (n === undefined ? { level: 0, label: 'Not enough data' } : { level: n < 35 ? 1 : n < 65 ? 2 : 3, label: `${n} of 100` })
export const Legend = ({ labels }: { labels: string[] }) => (
  <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] text-mute">
    {labels.map((l, i) => <li key={l} className="flex items-center gap-1.5"><Swatch level={i} />{l}</li>)}
  </ul>
)
export const SET_LABELS = SETS

export function useSuggestion() {
  const { t } = useTraining()
  const { today } = useDay()
  return suggest(t, [...READY, ...t.workouts], today, available(t.profile))
}

export function Body() {
  const { t } = useTraining()
  const { entries, today } = useDay()
  const nav = useNav()
  const [view, setView] = useState<'Most trained' | 'Strongest'>('Most trained')
  const [period, setPeriod] = useState<Period>('7 days')
  const body = bodyWeight(entries)
  const sets = weeklySets(t, today, period)
  const str = strength(t, today, body)
  const next = useSuggestion()
  const { find } = useTraining()
  const trained = view === 'Most trained'
  const shade = (m: Muscle) => (trained ? setShade(sets[m]) : scoreShade(str[m].score))
  const value = (m: Muscle) => (trained ? sets[m] : str[m].score ?? -1)
  const order = [...MUSCLE_IDS].sort((a, b) => value(b) - value(a))
  const strongest = MUSCLE_IDS.filter((m) => str[m].score !== undefined).sort((a, b) => str[b].score! - str[a].score!).slice(0, 3)
  const least = [...MUSCLE_IDS].sort((a, b) => sets[a] - sets[b] || (str[a].last ?? '').localeCompare(str[b].last ?? '')).slice(0, 3)
  const open = (muscle: Muscle) => nav.push({ name: 'muscle', muscle })
  const any = rowsOf(t).length > 0
  const list = (ms: Muscle[], text: (m: Muscle) => string) => ms.map((m, i) => (
    <button key={m} onClick={() => open(m)} className="press-row flex min-h-11 w-full items-center gap-2 border-t border-line px-3 py-1.5 text-left first-of-type:border-0">
      <span className="display w-4 text-[20px] text-hot-text">{i + 1}</span><span className="min-w-0 flex-1 text-[14px] font-semibold leading-[17px]">{MUSCLES[m]}<span className="block text-[13px] font-normal text-mute">{text(m)}</span></span>
    </button>
  ))
  return (
    <Screen title="Body map">
      <div className="flex"><Segmented label="View" value={view} options={['Most trained', 'Strongest'] as const} onChange={setView} /></div>
      {trained ? <div className="mt-1"><Chips scroll name="Period" options={same(Object.keys(PERIODS) as Period[])} value={[period]} onChange={setPeriod} /></div>
        : <p className="py-2 text-[14px] text-mute">Estimate, 0 to 100, from your best sets in the last 90 days: difficulty, reps or seconds, and weight{body ? '' : ` (compared with ${DEFAULT_WEIGHT} kg, because no body weight is logged)`}. How often you train doesn’t count.</p>}
      {!any && <div className="mb-2"><Empty>No sets logged yet. Finish a workout and the map fills in.</Empty></div>}
      <div className="card p-3">
        <BodyMap shade={shade} onPick={open} />
        <Legend labels={trained ? SETS : SCORES} />
        {trained && <p className="mt-1 text-center text-[13px] text-mute">Sets a week{period === '7 days' ? '' : ', on average'}. Main muscles count 1, helpers half. Stretches don’t count.</p>}
      </div>
      <div className="mt-2.5 grid grid-cols-2 items-start gap-2.5">
        <div className="card overflow-hidden pt-3"><h3 className="px-3 pb-1 text-[14px] font-bold">Strongest</h3>
          {strongest.length ? list(strongest, (m) => `${str[m].score} of 100`) : <p className="px-3 pb-3 text-[13px] leading-[18px] text-mute">Not enough data. A muscle needs {NEEDED} logged sessions.</p>}</div>
        <div className="card overflow-hidden pt-3"><h3 className="px-3 pb-1 text-[14px] font-bold">Least trained</h3>{list(least, (m) => `${sets[m]} sets a week`)}</div>
      </div>
      {next && <><Title>Suggested next</Title><Row title={next.name} detail={<>{aboutWorkout(next, find)}<br />{workoutMuscles(next, find)}</>} onClick={() => nav.push({ name: 'workout', workout: next })} /></>}
      <Title aside={trained ? 'sets a week' : 'estimate, 0 to 100'}>All muscles</Title>
      <div className="card overflow-hidden">
        {order.map((m) => {
          const v = value(m), top = trained ? Math.max(1, sets[order[0]]) : 100
          return (
            <button key={m} onClick={() => open(m)} className="press-row flex min-h-12 w-full items-center gap-3 border-t border-line px-4 py-2 text-left first:border-0">
              <span className="w-[132px] shrink-0 text-[14px] font-semibold leading-[18px]">{MUSCLES[m]}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-fill"><i className="block h-full rounded-full bg-hot" style={{ width: `${Math.max(0, v / top) * 100}%` }} /></span>
              <span className={`shrink-0 text-right ${v < 0 ? 'w-16 text-[12px] leading-[14px] text-mute' : 'display w-10 text-[20px]'}`}>{v < 0 ? 'Not enough data' : v}</span>
            </button>
          )
        })}
      </div>
    </Screen>
  )
}

/** A short workout for one muscle, from what there is to train with. */
function muscleWorkout(m: Muscle, all: Exercise[], w: { minutes: number; tier: Workout['tier'] }, ok: (e: Exercise) => boolean): Workout | undefined {
  const wish = { Beginner: 3, Intermediate: 5, Advanced: 7 }[w.tier]
  const list = all.filter((e) => e.kind === 'strength' && e.primary.includes(m) && ok(e))
    .sort((a, b) => Math.abs(a.level - wish) - Math.abs(b.level - wish) || +(b.primary[0] === m) - +(a.primary[0] === m)).slice(0, 4)
  if (!list.length) return
  return { id: `muscle-${m}`, name: `${MUSCLES[m]} focus`, focus: 'Full body', tier: w.tier, items: fill(list, Math.min(20, w.minutes), w.tier, 45, undefined, 4) }
}

export function MusclePage({ muscle: m }: { muscle: Muscle }) {
  const { t, all } = useTraining()
  const { entries, today } = useDay()
  const nav = useNav()
  const s = strength(t, today, bodyWeight(entries))[m]
  const have = available(t.profile)
  const train = muscleWorkout(m, all, t.profile, (e) => fits(e, have))
  const Trend = (s.trend ?? 0) < 0 ? TrendingDown : TrendingUp
  return (
    <Screen title={MUSCLES[m]} footer={<Button className="w-full" disabled={!train} onClick={() => train && nav.push({ name: 'workout', workout: train })}>Train this</Button>}>
      <div className="card p-4">
        <p className="text-[13px] text-mute">Strength, estimate</p>
        {s.score !== undefined ? <>
          <p className="display text-[64px] leading-[60px]">{s.score}<span className="text-[24px] text-mute"> of 100</span></p>
          <p className="mt-1 flex items-center gap-1.5 text-[14px] text-soft">{s.trend === undefined ? 'The trend shows after more than 30 days of training.' : s.trend === 0 ? 'Same as before the last 30 days' : <><Trend size={16} className="text-hot-text" aria-hidden /> {s.trend > 0 ? `Up ${s.trend}` : `Down ${-s.trend}`} from before the last 30 days</>}</p>
        </> : <><p className="display text-[36px] leading-10">Not enough data</p><p className="text-[14px] text-soft">{s.sessions} of {NEEDED} sessions logged with an exercise that targets it.</p></>}
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-2.5">
        <div className="card p-3"><dt className="text-[13px] text-mute">Last trained</dt><dd className="text-[17px] font-bold">{s.last ? relDay(s.last, today) : 'Never'}</dd></div>
        <div className="card p-3"><dt className="text-[13px] text-mute">Last 7 days</dt><dd className="text-[17px] font-bold">{weeklySets(t, today, '7 days')[m]} sets</dd></div>
      </dl>
      {s.points.length > 1 && <div className="mt-2.5"><Card title="Score per day" aside="estimate"><Line name={`${MUSCLES[m]} score`} points={s.points.slice(-20).map((p) => ({ label: shortDate(p.day), value: p.score }))} format={String} /></Card></div>}
      <Title>Best exercises</Title>
      {s.best.slice(0, 3).map((b) => <Row key={b.ex.id} title={b.ex.name} detail={setLabel(b.ex, b.set)} right={<span className="display grid w-16 place-items-center text-[24px]">{b.score}</span>} onClick={() => nav.push({ name: 'exercise', id: b.ex.id })} />)}
      {!s.best.length && <Empty>No scored sets in the last 90 days.</Empty>}
    </Screen>
  )
}

const WEEKS = 12
export function Progress() {
  const { t } = useTraining()
  const { entries, today } = useDay()
  const nav = useNav()
  const [muscle, setMuscle] = useState<Muscle>('chest')
  const rows = rowsOf(t)
  const names = [...new Map(rows.filter((r) => r.ex.level).toReversed().map((r) => [r.ex.id, r.ex])).values()].slice(0, 12)
  const [ex, setEx] = useState(names[0]?.id)
  const shown = names.find((e) => e.id === ex)
  const first = addDays(startOfWeek(today), -7 * (WEEKS - 1))
  const perWeek = weeks(entries, today, WEEKS)
  const label = (d: string, i: number) => (i === WEEKS - 1 ? 'This week' : `Week of ${shortDate(d)}`)
  const sets = Array.from({ length: WEEKS }, (_, i) => {
    const from = addDays(first, i * 7), to = addDays(from, 7)
    let n = 0
    for (const r of rows) if (r.session.day >= from && r.session.day < to && r.ex.kind !== 'mobility') n += r.ex.primary.includes(muscle) ? 1 : r.ex.secondary.includes(muscle) ? 0.5 : 0
    return { label: label(from, i), value: n }
  })
  const best = records(t)
  return (
    <Screen title="Progress">
      <Card title="Workouts per week" aside="12 weeks"><Bars name="Workouts per week" points={perWeek.map((w, i) => ({ label: label(w.start, i), value: w.sessions }))} format={(v) => `${v} ${v === 1 ? 'workout' : 'workouts'}`} /></Card>
      <Title>Sets per muscle</Title>
      <Chips scroll name="Muscle" options={pairs(MUSCLES)} value={[muscle]} onChange={setMuscle} />
      <div className="mt-1.5"><Card title={MUSCLES[muscle]} aside="12 weeks"><Bars name={`${MUSCLES[muscle]} sets per week`} points={sets} format={(v) => `${v} sets`} /></Card></div>
      <Title>Exercise over time</Title>
      {shown ? <>
        <Chips scroll name="Exercise" options={names.map((e) => [e.id, e.name] as const)} value={[shown.id]} onChange={setEx} />
        <div className="mt-1.5"><ExerciseChart ex={shown} /></div>
      </> : <Empty>Log an exercise to see its reps and weight over time.</Empty>}
      <Title aside={best.length ? `${best.length}` : undefined}>Personal records</Title>
      {best.map((r) => <Row key={r.ex.id} title={r.ex.name} detail={relDay(r.session.day, today)} right={<span className="grid shrink-0 place-items-center pr-4 font-bold">{setLabel(r.ex, r.set)}</span>} onClick={() => nav.push({ name: 'exercise', id: r.ex.id })} />)}
      {!best.length && <Empty>No records yet. Your best set of each exercise shows up here.</Empty>}
    </Screen>
  )
}
