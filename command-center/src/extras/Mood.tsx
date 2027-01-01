import { Smile } from 'lucide-react'
import { tick } from '../lib/haptics'
import { patterns } from '../lib/review'
import { series } from '../lib/stats'
import { add, put, useStore } from '../lib/store'
import { addDays, relDay, zoned, type Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { Screen, Title, useDay, useNav } from '../training/ui'
import { Line } from '../ui/Charts'
import { Card, Empty } from '../ui/kit'
import type { ViewProps } from '../views/shared'

const WORDS = { mood: ['Very low', 'Low', 'Okay', 'Good', 'Great'], energy: ['Empty', 'Tired', 'Okay', 'Fresh', 'Full of energy'] } as const
type Feeling = keyof typeof WORDS
const LABEL = { mood: 'Mood', energy: 'Energy' } as const
const reading = (entries: Entry[], m: Feeling, day: Day) => series(entries, m).find((e) => e.day === day)

/** Five steps to tap. Tapping another one later the same day corrects it. */
function Scale({ m, entries, today }: { m: Feeling; entries: Entry[]; today: Day }) {
  const now = reading(entries, m, today)
  const set = (value: number) => {
    tick(12)
    const text = `${m} ${value}`
    if (now) put({ ...now, value, text })
    else add({ kind: 'metric', metric: m, value, text, day: today, time: zoned(Date.now()).time })
  }
  return (
    <div className="mt-3">
      <p className="flex justify-between text-[14px]"><span className="font-semibold">{LABEL[m]}</span><span className="text-mute">{now ? WORDS[m][now.value - 1] : 'Not yet today'}</span></p>
      <div role="group" aria-label={LABEL[m]} className="mt-1.5 flex gap-1.5">
        {WORDS[m].map((w, i) => (
          <button key={w} aria-pressed={now?.value === i + 1} aria-label={`${LABEL[m]} ${i + 1}, ${w.toLowerCase()}`} onClick={() => set(i + 1)}
            className={`press h-11 min-w-0 flex-1 rounded-[12px] text-[16px] font-bold ${now?.value === i + 1 ? 'bg-hot text-black' : now && i < now.value ? 'bg-hot/25 text-fg' : 'bg-line text-soft'}`}>{i + 1}</button>
        ))}
      </div>
    </div>
  )
}

export function MoodCard({ entries, today }: ViewProps) {
  const nav = useNav()
  return (
    <Card title="How you feel" Icon={Smile} aside={<button onClick={() => { tick(); nav.push({ name: 'mood' }) }} className="press -my-3.5 -mr-1 h-11 px-1 font-semibold text-hot-text">History</button>}>
      <Scale m="mood" entries={entries} today={today} />
      <Scale m="energy" entries={entries} today={today} />
    </Card>
  )
}

export function PatternCards() {
  const { targets, habits } = useStore()
  const { entries, today } = useDay()
  const list = patterns(entries, targets, habits, today)
  return list.length ? <>
    {list.map((p) => (
      <div key={p.text} className="card mb-2 p-4">
        <p className="font-semibold">{p.text}</p>
        <p className="mt-0.5 text-[14px] text-mute">{p.with.toFixed(1)} against {p.without.toFixed(1)}, from {p.days[0]} and {p.days[1]} days.</p>
      </div>
    ))}
    <p className="text-[13px] text-mute">These happen together in your log. That doesn’t prove one causes the other.</p>
  </> : <Empty>Nothing clear yet. Comet compares days once there are at least 10 with a mood or energy, and only shows a clear difference.</Empty>
}

export function MoodPage() {
  const { entries, today } = useDay()
  return (
    <Screen title="Mood and energy">
      <section className="card p-4 pt-1"><Scale m="mood" entries={entries} today={today} /><Scale m="energy" entries={entries} today={today} /></section>
      <Title aside="60 days">Over time</Title>
      {(['mood', 'energy'] as const).map((m) => {
        const points = series(entries, m).filter((e) => e.day > addDays(today, -60) && e.day <= today).map((e) => ({ label: relDay(e.day, today), value: e.value }))
        return points.length > 1 && <div key={m} className="card mb-2.5 p-3"><h4 className="text-[13px] font-semibold">{LABEL[m]}</h4><Line name={LABEL[m]} points={points} format={(v) => `${v} of 5`} /></div>
      })}
      {(['mood', 'energy'] as const).every((m) => series(entries, m).length < 2) && <Empty>A line appears after two days. You can also type “mood 4” or “energy 3”.</Empty>}
      <Title>Patterns</Title>
      <PatternCards />
    </Screen>
  )
}
