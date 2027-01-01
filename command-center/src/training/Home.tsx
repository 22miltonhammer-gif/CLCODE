import { memo } from 'react'
import { BarChart3, CalendarDays, Check, Dumbbell, Flame, ListPlus, Play, Settings2, Sparkles, Target } from 'lucide-react'
import { Col, COLUMNS, Segmented } from '../ui/kit'
import { tick } from '../lib/haptics'
import { weeks } from '../lib/stats'
import { relInline, startOfWeek, weekday, addDays } from '../lib/time'
import type { ViewProps } from '../views/shared'
import { BodyMap } from './BodyMap'
import { Legend, SET_LABELS, setShade, useSuggestion } from './Body'
import { weekStreak } from './day'
import { weeklySets } from './stats'
import { activeSession, setProfile } from './store'
import type { Workout } from './types'
import { aboutWorkout, Button, equipmentLabel, useDay, useNav, useTraining, workoutMuscles } from './ui'
import { useStart } from './Workouts'

/** The plan's workout for a weekday, as something that can be started. */
function planned(routine: ReturnType<typeof useTraining>['t']['routines'][number], day: number): Workout | undefined {
  const d = routine.days.find((x) => x.weekday === day)
  return d && { id: `plan-${d.weekday}`, name: d.title, focus: 'Full body', tier: routine.prefs.tier, items: d.items, note: d.reason }
}

/** What the Start button starts today: the plan's day, or else a pick that fits. */
export function useNextWorkout() {
  const { t } = useTraining()
  const { today } = useDay()
  const suggestion = useSuggestion()
  const routine = t.routines.find((r) => r.active)
  const plan = routine && planned(routine, weekday(today))
  return { active: activeSession(t), routine, plan, workout: plan ?? suggestion, doneToday: t.sessions.some((s) => s.finished && s.day === today) }
}

export const Training = memo(function Training({ entries, targets, today }: ViewProps) {
  const { t, find } = useTraining()
  const nav = useNav()
  const start = useStart()
  const { active, routine, plan, workout, doneToday } = useNextWorkout()
  const next = routine && [1, 2, 3, 4, 5, 6, 7].find((n) => planned(routine, (weekday(today) + n) % 7))
  const week = weeks(entries, today, 1)[0].sessions
  const streak = weekStreak(entries, today)
  const sets = weeklySets(t, today, '7 days')
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today), i))
  const trained = new Set(entries.filter((e) => e.kind === 'workout').map((e) => e.day))

  const links = [
    ['Exercises', Dumbbell, 'library'], ['Workouts', Target, 'workouts'], ['History', CalendarDays, 'history'],
    ['Progress', BarChart3, 'progress'], ['Plan my week', Sparkles, 'plan'], ['Setup', Settings2, 'setup'],
  ] as const
  const gear = t.profile.place === 'Gym' ? 'All gym equipment' : equipmentLabel(t.profile.equipment)
  return (
    <Col className={COLUMNS}><Col>
      <div className="flex items-center gap-3">
        <Segmented label="Where you train" value={t.profile.place} options={['Home', 'Gym'] as const} onChange={(place) => { tick(); setProfile({ place }) }} />
        <button onClick={() => { tick(); nav.push({ name: 'setup' }) }} className="press min-h-11 min-w-0 flex-1 text-right text-[13px] leading-4 text-mute">{gear}</button>
      </div>

      <section className="card mt-2.5 p-4" aria-label="Today’s workout">
        {active ? <>
          <p className="text-[13px] text-mute">In progress</p>
          <h2 className="display text-[42px] uppercase leading-[39px]">{active.title}</h2>
          <p className="mt-2 text-soft">{t.sets.filter((s) => s.session === active.id).length} sets logged, all saved.</p>
          <Button className="mt-4 w-full !min-h-16 !text-[22px]" onClick={() => nav.push({ name: 'player' })}><Play size={24} fill="currentColor" /> Resume</Button>
        </> : workout ? <>
          <p className="flex items-center gap-1 text-[13px] text-mute">{doneToday && <Check size={14} strokeWidth={3} className="text-hot-text" aria-hidden />}
            {doneToday ? 'You trained today. Want more?' : plan ? 'Today’s plan' : routine ? `Rest day.${next ? ` Next: ${planned(routine, (weekday(today) + next) % 7)!.name}, ${relInline(addDays(today, next), today)}.` : ''} If you still want to train:` : 'Today’s workout, picked for you'}</p>
          <h2 className="display mt-1 text-[42px] uppercase leading-[39px]">{workout.name}</h2>
          <p className="mt-2 text-soft">{aboutWorkout(workout, find)}</p>
          <p className="text-[14px] text-mute">{workoutMuscles(workout, find)}</p>
          <Button className="mt-4 w-full !min-h-16 !text-[22px]" onClick={() => start(workout, workout === plan)}><Play size={24} fill="currentColor" /> Start</Button>
          <div className="mt-1 flex">
            <button onClick={() => { tick(); nav.push({ name: 'workout', workout, from: workout === plan ? 'plan' : undefined }) }} className="press h-11 flex-1 text-[14px] font-semibold text-hot-text">See exercises</button>
            <button onClick={() => { tick(); nav.push({ name: 'workouts' }) }} className="press h-11 flex-1 text-[14px] font-semibold text-hot-text">Choose another</button>
          </div>
        </> : <p>No ready workout fits. Choose one in Workouts.</p>}
      </section>

      <Button kind="plain" className="mt-2.5 w-full !min-h-14" onClick={() => nav.push({ name: 'quick' })}><ListPlus size={20} /> Quick log</Button>

      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button onClick={() => { tick(); nav.push({ name: 'setup' }) }} className="press card p-3 text-left" aria-label={`${week} of ${targets.sessions} workouts this week. Change goal`}>
          <span className="text-[13px] font-semibold">This week</span>
          <span className="mt-1 block text-[13px] text-mute"><span className="display mr-1 text-[40px] leading-10 text-fg">{week}</span>of {targets.sessions} workouts</span>
          <span className="mt-2 flex gap-1" aria-hidden>{days.map((d) => <i key={d} className={`h-1.5 flex-1 rounded-full ${trained.has(d) && d <= today ? 'bg-hot' : 'bg-fill'}`} />)}</span>
        </button>
        <div className="card p-3">
          <span className="flex items-center gap-1 text-[13px] font-semibold"><Flame size={14} className="text-hot-text" aria-hidden /> Streak</span>
          <p className="mt-1 text-[13px] text-mute"><span className="display mr-1 text-[40px] leading-10 text-fg">{streak}</span>{streak === 1 ? 'week' : 'weeks'} in a row</p>
          <p className="mt-1 text-[12px] leading-[14px] text-mute">One workout a week keeps it</p>
        </div>
      </div>

      </Col><Col>
      <button onClick={() => { tick(); nav.push({ name: 'body' }) }} className="press card mt-2.5 desk:mt-0 block w-full p-3 text-left" aria-label="Body map, last 7 days. Open">
        <span className="flex justify-between text-[13px]"><b className="font-semibold">Trained in the last 7 days</b><span className="text-mute">sets</span></span>
        <div className="mx-auto mt-2 max-w-[210px] desk:max-w-[300px]"><BodyMap shade={(m) => setShade(sets[m])} /></div>
        <Legend labels={SET_LABELS} />
      </button>

      <section aria-label="More training pages" className="mt-2.5 grid grid-cols-3 gap-2.5">
        {links.map(([label, Icon, name]) => (
          <button key={name} onClick={() => { tick(); nav.push({ name }) }} className="press card flex h-[84px] flex-col items-center justify-center gap-1.5 text-[14px] font-semibold"><Icon size={22} className="text-hot-text" aria-hidden />{label}</button>
        ))}
      </section>
    </Col></Col>
  )
})
