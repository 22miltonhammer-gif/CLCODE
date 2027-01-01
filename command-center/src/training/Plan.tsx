import { useEffect, useRef, useState } from 'react'
import { Loader, RefreshCw, Sparkles } from 'lucide-react'
import { Empty } from '../ui/kit'
import { askPlan } from './ask'
import { buildDay, buildPlan, checkPlan, fallback, WEEK } from './plan'
import { saveRoutine, setProfile, uid } from './store'
import { available, EQUIPMENT, GOALS, MUSCLES, TIERS, type PlanDay, type Prefs, type Routine, type Strain } from './types'
import { aboutWorkout, Button, Chip, Chips, Danger, pairs, Row, same, Screen, Title, toggle, useDay, useNav, useTraining } from './ui'
import { ItemsEditor } from './Workouts'
import { minutesOf, READY } from './workouts'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const STRAINS: [Strain | 'other', string][] = [['wrists', 'Wrists'], ['shoulders', 'Shoulders'], ['knees', 'Knees'], ['back', 'Back'], ['ankles', 'Ankles'], ['other', 'Something else']]

export function PlanPage() {
  const { t, find, all } = useTraining()
  const { today } = useDay()
  const nav = useNav()
  const running = t.routines.find((r) => r.active)
  const [draft, setDraft] = useState<Routine | null>(running ?? null)
  const [p, setP] = useState<Prefs>(running?.prefs ?? {
    goal: t.profile.goal, tier: t.profile.tier, equipment: available(t.profile), muscles: [], days: 3, minutes: t.profile.minutes, avoid: [], strain: [],
  })
  const [other, setOther] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [version, setVersion] = useState(0)
  const alert = useRef<HTMLDivElement>(null)
  // The button sits at the bottom, the message at the top.
  useEffect(() => { if (problem) alert.current?.scrollIntoView({ block: 'center' }) }, [problem])
  const set = (x: Partial<Prefs>) => setP({ ...p, ...x })
  const show = (days: PlanDay[]) => { setProblem(''); setDraft({ id: uid(), created: Date.now(), active: true, prefs: p, days }); setVersion((v) => v + 1) }

  const onPhone = () => {
    const days = buildPlan(t, all, p)
    const bad = checkPlan(days, p, find)
    if (bad.length) setProblem('No full week fits these answers.')
    else show(days)
  }
  const make = async () => {
    setProblem('')
    if (!__ASSISTANT__) return onPhone()
    setBusy(true)
    const r = await askPlan(t, p, find, today)
    setBusy(false)
    if ('days' in r) show(r.days)
    else setProblem(r.problem)
  }

  if (draft) {
    const saved = t.routines.some((r) => r.id === draft.id && r.days === draft.days)
    const change = (k: number, f: (d: PlanDay) => PlanDay) => setDraft((d) => d && { ...d, days: d.days.map((x, n) => (n === k ? f(x) : x)) })
    const again = (k: number) => {
      const old = draft.days[k]
      const index = WEEK[draft.prefs.days].indexOf(old.weekday)
      const d = buildDay(t, all, draft.prefs, index < 0 ? k : index, draft.days.filter((_, n) => n !== k), new Set(old.items.map((i) => i.ex)))
      if (d) { change(k, () => ({ ...d, weekday: old.weekday })); setVersion((v) => v + 1) }
    }
    const empty = draft.days.some((d) => !d.items.length)
    return (
      <Screen title="Your week" footer={saved
        ? <div className="flex gap-2"><Danger solid className="flex-1" sure="Tap again to stop it" onClick={() => { saveRoutine({ ...draft, active: false }); nav.home() }}>Stop this plan</Danger>
          <Button kind="plain" className="flex-1" onClick={() => setDraft(null)}>New plan</Button></div>
        : <div className="flex gap-2"><Button kind="plain" className="flex-1" onClick={() => setDraft(null)}>Change answers</Button>
          <Button className="flex-1" disabled={empty} onClick={() => { saveRoutine(draft); setProfile({ goal: draft.prefs.goal }); nav.home() }}>{empty ? 'A day is empty' : 'Save plan'}</Button></div>}>
        <p className="text-[14px] text-mute">{draft.prefs.goal}, {draft.prefs.tier.toLowerCase()}, {draft.prefs.days} {draft.prefs.days === 1 ? 'day' : 'days'}, {draft.prefs.minutes} minutes. Reps go up as you log them, then the exercise gets harder.</p>
        {draft.days.map((d, k) => (
          <section key={d.weekday} className="mt-7">
            <Title aside={`${minutesOf(d.items, find)} min`}>{DAYS[d.weekday]}: {d.title}</Title>
            <p className="-mt-1 mb-2 text-[14px] text-soft">{d.reason}</p>
            <ItemsEditor key={version} items={d.items} onChange={(f) => change(k, (x) => ({ ...x, items: f(x.items) }))} />
            <Button kind="plain" className="mt-2 w-full" onClick={() => again(k)}><RefreshCw size={17} /> New version of {DAYS[d.weekday]}</Button>
          </section>
        ))}
      </Screen>
    )
  }

  const instead = problem ? fallback(t, [...READY, ...t.workouts], p, today) : undefined
  return (
    <Screen title="Plan my week" footer={busy ? <p role="status" className="flex min-h-12 items-center justify-center gap-2 font-semibold"><Loader size={18} className="animate-spin text-hot-text" /> Making your plan…</p>
      : <Button className="w-full" onClick={() => void make()}><Sparkles size={18} /> {problem ? 'Try again' : 'Make my plan'}</Button>}>
      {!__ASSISTANT__ && <p className="text-[14px] text-mute">Made on this device from your answers and logged results, with fixed rules. It works offline and isn’t AI.</p>}
      {problem && (
        <div ref={alert} role="alert" className="mb-2">
          <p className="card px-4 py-3">{problem} {instead ? 'This ready workout fits your answers:' : 'No ready workout fits them either. Allow more exercises or equipment.'}</p>
          {instead && <div className="mt-2"><Row title={instead.name} detail={aboutWorkout(instead, find)} onClick={() => nav.push({ name: 'workout', workout: instead })} /></div>}
          {__ASSISTANT__ && <Button kind="plain" className="w-full" onClick={onPhone}>Make a plan without AI</Button>}
        </div>
      )}
      <Title>Goal</Title>
      <Chips name="Goal" options={same(GOALS)} value={[p.goal]} onChange={(goal) => set({ goal })} />
      <Title>Experience</Title>
      <Chips name="Experience" options={same(TIERS)} value={[p.tier]} onChange={(tier) => set({ tier })} />
      <Title>Equipment</Title>
      <div className="flex flex-wrap gap-x-2">
        <Chip on={!p.equipment.length} onClick={() => set({ equipment: [] })}>None</Chip>
        {pairs(EQUIPMENT).map(([q, l]) => <Chip key={q} on={p.equipment.includes(q)} onClick={() => set({ equipment: toggle(p.equipment, q) })}>{l}</Chip>)}
      </div>
      <Title>Days a week</Title>
      <Chips name="Days a week" options={same(['1', '2', '3', '4', '5', '6', '7'])} value={[String(p.days)]} onChange={(d) => set({ days: +d })} />
      <Title>Minutes per workout</Title>
      <Chips name="Minutes per workout" options={same(['10', '20', '30', '45', '60'])} value={[String(p.minutes)]} onChange={(m) => set({ minutes: +m })} />
      <Title aside="Optional">Extra focus on</Title>
      <Chips name="Extra focus on" options={pairs(MUSCLES)} value={p.muscles} onChange={(m) => set({ muscles: toggle(p.muscles, m) })} />
      <Title aside="Optional">Exercises to avoid</Title>
      <div className="flex flex-wrap gap-x-2">
        {p.avoid.map((id) => <Chip key={id} on onClick={() => set({ avoid: toggle(p.avoid, id) })} label={`${find(id)?.name}, avoided. Remove`}>{find(id)?.name}</Chip>)}
        <Chip on={false} onClick={() => nav.push({ name: 'library', title: 'Avoid exercise', pick: (id) => setP((now) => (now.avoid.includes(id) ? now : { ...now, avoid: [...now.avoid, id] })) })}>Choose…</Chip>
      </div>
      <Title aside="Optional">Pain, injuries or limits</Title>
      <Chips name="Pain, injuries or limits" options={STRAINS} value={[...p.strain, ...(other ? ['other' as const] : [])]} onChange={(s) => (s === 'other' ? setOther(!other) : set({ strain: toggle(p.strain, s) }))} />
      {(p.strain.length > 0 || other) && <div className="mt-2"><Empty>
        {p.strain.length > 0 && 'Exercises that load these areas are left out. '}{other && 'Add anything that bothers you under “Exercises to avoid”. '}Comet can’t judge an injury. With pain or an injury, ask a doctor or physiotherapist before you train.
      </Empty></div>}
    </Screen>
  )
}
