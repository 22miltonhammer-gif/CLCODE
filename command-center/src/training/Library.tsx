import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Search, Star } from 'lucide-react'
import { Line } from '../ui/Charts'
import { Card, Empty } from '../ui/kit'
import { relDay, shortDate } from '../lib/time'
import { amountOf, lastTime, records, rowsOf, setLabel } from './stats'
import { saveExercise, toggleFavourite, uid } from './store'
import { available, EQUIPMENT, fits, MUSCLES, type Equipment, type Exercise, type Muscle } from './types'
import { Button, Chip, Chips, equipmentLabel, field, muscleList, pairs, Row, Screen, Stepper, Title, toggle, useDay, useNav, useTraining } from './ui'

const LEVELS = { easy: '1 to 3', mid: '4 to 6', hard: '7 to 10' } as const
type Level = keyof typeof LEVELS
const inLevel = (n: number, l: Level) => (l === 'easy' ? n <= 3 : l === 'mid' ? n > 3 && n < 7 : n > 6)

export const StarButton = ({ id, name }: { id: string; name: string }) => {
  const { t } = useTraining()
  const on = t.profile.favourites.includes(id)
  return (
    <button aria-label={`Favourite ${name}`} aria-pressed={on} onClick={() => toggleFavourite(id)} className="press grid w-12 shrink-0 place-items-center">
      <Star size={20} className={on ? 'text-hot-text' : 'text-mute'} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

/** The library, and the picker for swapping or adding an exercise. `near` puts easier, harder and similar ones first. */
export function Library({ title = 'Exercises', near, pick }: { title?: string; near?: string; pick?: (id: string) => void }) {
  const { t, all, find } = useTraining()
  const nav = useNav()
  const old = near ? find(near) : undefined
  const [text, setText] = useState('')
  const [muscle, setMuscle] = useState<Muscle[]>(old ? old.primary.slice(0, 1) : [])
  const [gear, setGear] = useState<(Equipment | 'none' | 'mine')[]>(pick ? ['mine'] : [])
  const [level, setLevel] = useState<Level[]>([])
  const [stars, setStars] = useState(false)
  const have = available(t.profile)
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const list = all.filter((e) => {
    const hay = `${e.name} ${muscleList([...e.primary, ...e.secondary])} ${equipmentLabel(e.equipment)}`.toLowerCase().replace(/-/g, '')
    return words.every((w) => hay.includes(w.replace(/-/g, '')))
      && (!muscle.length || muscle.some((m) => e.primary.includes(m) || (!pick && e.secondary.includes(m))))
      && (!gear.length || gear.some((g) => (g === 'none' ? !e.equipment.length : g === 'mine' ? fits(e, have) : e.equipment.includes(g))))
      && (!level.length || level.some((l) => inLevel(e.level, l)))
      && (!stars || t.profile.favourites.includes(e.id)) && e.id !== near
  }).sort((a, b) => (old ? Math.abs(a.level - old.level) - Math.abs(b.level - old.level) : 0)
    || +b.primary.some((m) => muscle.includes(m)) - +a.primary.some((m) => muscle.includes(m)) || a.name.localeCompare(b.name))
  const quick = [[old?.easier, 'Easier'], [old?.harder, 'Harder']].flatMap(([id, l]) => { const e = id && find(id); return e ? [{ e, l }] : [] })
  const choose = (e: Exercise) => { if (pick) { pick(e.id); nav.pop() } else nav.push({ name: 'exercise', id: e.id }) }
  const filtered = !!(words.length || muscle.length || gear.length || level.length || stars)
  return (
    <Screen title={title} aside={<button aria-label="New exercise" onClick={() => nav.push({ name: 'newExercise', done: pick && ((id) => { pick(id); nav.pop() }) })} className="press card grid size-11 place-items-center"><Plus size={20} /></button>}>
      <label className="relative block">
        <Search size={18} className="absolute left-4 top-[15px] text-mute" aria-hidden />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search exercises" aria-label="Search exercises" type="text" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} className={`${field} pl-11`} />
      </label>
      <div className="mt-1.5 space-y-0">
        <Chips scroll name="Muscle" options={pairs(MUSCLES)} value={muscle} onChange={(m) => setMuscle(muscle[0] === m ? [] : [m])} />
        <Chips scroll name="Equipment" options={[['mine', 'What I have'], ['none', 'No equipment'], ...pairs(EQUIPMENT)]} value={gear} onChange={(g) => setGear(gear[0] === g ? [] : [g])} />
        <div className="strip -mx-4 flex gap-2 px-4">
          <Chip on={stars} onClick={() => setStars(!stars)}>Favourites</Chip>
          {pairs(LEVELS).map(([l, n]) => <Chip key={l} on={level.includes(l)} label={`Difficulty ${n}`} onClick={() => setLevel(level[0] === l ? [] : [l])}>Level {n}</Chip>)}
        </div>
      </div>
      {quick.length > 0 && <div className="mt-2 flex gap-2">
        {quick.map(({ e, l }) => <Button key={l} kind="plain" className="flex-1 text-[14px] leading-[18px]" onClick={() => choose(e)}>{l}: {e.name}</Button>)}
      </div>}
      <p className="py-2 text-[13px] text-mute" role="status">{list.length} {list.length === 1 ? 'exercise' : 'exercises'}</p>
      {list.map((e) => (
        <Row key={e.id} title={<>{e.name}{e.custom && <span className="ml-2 text-[13px] font-normal text-hot-text">Yours</span>}</>}
          detail={`${muscleList(e.primary)}. Level ${e.level}, ${equipmentLabel(e.equipment).toLowerCase()}`} onClick={() => choose(e)}
          right={<StarButton id={e.id} name={e.name} />} />
      ))}
      {!list.length && <Empty>{stars && !t.profile.favourites.length ? 'No favourites yet. Tap the star on an exercise to keep it here.' : 'Nothing matches. Remove a filter, or add your own exercise with the plus.'}</Empty>}
      {!list.length && filtered && <Button kind="plain" className="mt-2 w-full" onClick={() => { setText(''); setMuscle([]); setGear([]); setLevel([]); setStars(false) }}>Clear search and filters</Button>}
    </Screen>
  )
}

/** Best set of each session over time: weight if it was lifted, otherwise reps or seconds. */
export function ExerciseChart({ ex }: { ex: Exercise }) {
  const { t } = useTraining()
  const rows = rowsOf(t).filter((r) => r.ex.id === ex.id && amountOf(ex, r.set))
  const heavy = rows.some((r) => r.set.weight)
  const days = new Map<string, number>()
  for (const r of rows) days.set(r.session.day, Math.max(days.get(r.session.day) ?? 0, heavy ? r.set.weight ?? 0 : amountOf(ex, r.set)))
  const points = [...days].slice(-20).map(([d, value]) => ({ label: shortDate(d), value }))
  if (!points.length) return <Empty>Nothing logged for this exercise yet.</Empty>
  return (
    <Card title={heavy ? 'Heaviest set' : ex.unit === 'seconds' ? 'Longest set' : 'Most reps in a set'} aside={`${points.length} ${points.length === 1 ? 'day' : 'days'}`}>
      <Line name={ex.name} points={points} format={(v) => (heavy ? `${v} kg` : ex.unit === 'seconds' ? `${v} s` : `${v}`)} />
    </Card>
  )
}

export function ExercisePage({ id }: { id: string }) {
  const { t, find } = useTraining()
  const { today } = useDay()
  const nav = useNav()
  const e = find(id)
  if (!e) return <Screen title="Exercise"><Empty>This exercise no longer exists.</Empty></Screen>
  const last = lastTime(t, id), best = records(t).find((r) => r.ex.id === id)
  const other = (to: string | undefined, label: string, Icon: typeof ArrowUp) => {
    const x = to && find(to)
    return <Button kind="plain" disabled={!x} className="flex-1 flex-col !gap-0 text-center text-[15px] leading-5" onClick={() => x && nav.replace({ name: 'exercise', id: x.id })}>
      <span className="flex items-center gap-1 text-[13px] font-normal text-mute"><Icon size={13} /> {label}</span>{x ? x.name : 'None'}
    </Button>
  }
  return (
    <Screen title={e.name} aside={<div className="flex h-11"><StarButton id={id} name={e.name} /></div>}
      footer={<Button className="w-full" onClick={() => nav.push({ name: 'quick', exercise: id })}>Log this exercise</Button>}>
      <dl className="card grid grid-cols-3 gap-2 p-3 text-[13px] text-mute">
        <div><dt>Difficulty</dt><dd className="display text-[28px] leading-8 text-fg">{e.level}<span className="text-[16px] text-mute"> of 10</span></dd></div>
        <div><dt>Counted in</dt><dd className="text-[15px] font-semibold text-fg">{e.unit === 'seconds' ? 'Seconds' : 'Reps'}{e.sided && ', each side'}</dd></div>
        <div><dt>Equipment</dt><dd className="text-[15px] font-semibold text-fg">{equipmentLabel(e.equipment)}</dd></div>
      </dl>
      <Title>How to do it</Title>
      <p className="text-soft">{e.how || 'No instructions added.'}</p>
      <Title>Common mistakes</Title>
      <p className="text-soft">{e.mistakes || 'None added.'}</p>
      <Title>Muscles</Title>
      <p><span className="text-mute">Main: </span>{muscleList(e.primary)}</p>
      {e.secondary.length > 0 && <p><span className="text-mute">Also: </span>{muscleList(e.secondary)}</p>}
      <div className="mt-4 flex gap-2">{other(e.easier, 'Easier', ArrowDown)}{other(e.harder, 'Harder', ArrowUp)}</div>
      <Title>Your results</Title>
      {last.length > 0 && <p className="mb-2 text-soft">
        {relDay(last[0].session.day, today)}: {last.map((r) => setLabel(e, r.set)).join(', ')}.{best && ` Record: ${setLabel(e, best.set)}.`}
      </p>}
      <ExerciseChart ex={e} />
      {e.custom && <Button kind="plain" className="mt-4 w-full" onClick={() => nav.push({ name: 'newExercise', id })}>Edit exercise</Button>}
    </Screen>
  )
}

export function NewExercise({ id, done }: { id?: string; done?: (id: string) => void }) {
  const { find } = useTraining()
  const nav = useNav()
  const [e, setE] = useState<Exercise>(() => (id && find(id)) || {
    id: uid(), name: '', primary: [], secondary: [], equipment: [], level: 3, unit: 'reps', kind: 'strength', how: '', mistakes: '', strain: [], custom: true,
  })
  const set = (p: Partial<Exercise>) => setE({ ...e, ...p })
  // Each tap moves a muscle on: main, then helper, then off.
  const cycle = (m: Muscle) => (e.primary.includes(m) ? set({ primary: toggle(e.primary, m), secondary: [...e.secondary, m] })
    : e.secondary.includes(m) ? set({ secondary: toggle(e.secondary, m) }) : set({ primary: [...e.primary, m] }))
  const ok = !!e.name.trim() && e.primary.length > 0
  const choose = (key: 'easier' | 'harder') => nav.push({ name: 'library', title: key === 'easier' ? 'Easier version' : 'Harder version', pick: (x) => setE((now) => ({ ...now, [key]: x })) })
  return (
    <Screen title={id ? 'Edit exercise' : 'New exercise'} footer={
      <Button className="w-full" disabled={!ok} onClick={() => { saveExercise({ ...e, name: e.name.trim() }); nav.pop(); done?.(e.id) }}>{ok ? 'Save exercise' : 'Add a name and a main muscle'}</Button>}>
      <input aria-label="Name" value={e.name} maxLength={50} onChange={(x) => set({ name: x.target.value })} placeholder="Name" autoComplete="off" className={field} />
      <Title aside="Tap again for a helper">Muscles</Title>
      <div className="flex flex-wrap gap-x-2">
        {pairs(MUSCLES).map(([m, l]) => <Chip key={m} on={e.primary.includes(m)} onClick={() => cycle(m)}>{l}{e.primary.includes(m) ? ', main' : e.secondary.includes(m) ? ', helper' : ''}</Chip>)}
      </div>
      <Title>Equipment</Title>
      <Chips name="Equipment" options={pairs(EQUIPMENT)} value={e.equipment} onChange={(q) => set({ equipment: toggle(e.equipment, q) })} />
      <Title>Type</Title>
      <Chips name="Type" options={[['strength', 'Strength'], ['cardio', 'Cardio'], ['mobility', 'Stretching']]} value={[e.kind]} onChange={(kind) => set({ kind })} />
      <Chips name="Counted in" options={[['reps', 'Reps'], ['seconds', 'Seconds']]} value={[e.unit]} onChange={(unit) => set({ unit })} />
      <div className="mt-3"><Stepper label="Difficulty" unit="Difficulty, 1 to 10" value={e.level} min={1} max={10} onChange={(v) => set({ level: Math.round(v) })} /></div>
      <Title>Instructions</Title>
      <textarea aria-label="Instructions" rows={3} maxLength={400} value={e.how} onChange={(x) => set({ how: x.target.value })} placeholder="How to do it" className={`${field} h-auto select-text py-3`} />
      <textarea aria-label="Common mistakes" rows={2} maxLength={300} value={e.mistakes} onChange={(x) => set({ mistakes: x.target.value })} placeholder="Common mistakes" className={`${field} mt-2 h-auto select-text py-3`} />
      <div className="mt-3 flex gap-2">
        <Button kind="plain" className="flex-1 text-[14px]" onClick={() => choose('easier')}>Easier: {(e.easier && find(e.easier)?.name) || 'choose'}</Button>
        <Button kind="plain" className="flex-1 text-[14px]" onClick={() => choose('harder')}>Harder: {(e.harder && find(e.harder)?.name) || 'choose'}</Button>
      </div>
    </Screen>
  )
}

