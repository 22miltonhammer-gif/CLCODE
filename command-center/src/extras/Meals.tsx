import { useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { tick } from '../lib/haptics'
import { aboutMeal, again, earlierMeals, usualMeals } from '../lib/meals'
import { parse } from '../lib/parse'
import { change, setMeals, uid, useStore } from '../lib/store'
import { relDay, type Day } from '../lib/time'
import type { Entry, Food } from '../lib/types'
import { Button, Danger, field, Screen, Title, useDay, useNav } from '../training/ui'
import { describe, Empty } from '../ui/kit'

const small = 'press min-h-11 px-1 text-[14px] font-semibold text-hot-text'

/** Saved meals, what you eat often and what you ate before, to log on `day` with one tap. */
export function MealsPage({ day }: { day: Day }) {
  const { meals } = useStore()
  const { entries, today, log, say } = useDay()
  const nav = useNav()
  const [added, setAdded] = useState<Record<string, number>>({})
  // Worked out once, so nothing jumps from under your finger while you add things.
  const [known] = useState(entries)
  const often = usualMeals(known, today, meals), before = earlierMeals(known, day)
  const count = (id: string) => setAdded((a) => ({ ...a, [id]: (a[id] ?? 0) + 1 }))
  const addAll = (id: string, list: Food[]) => {
    const now = Date.now()
    const made = list.map((m, i) => ({ ...again(m, day, now), id: uid() + i, created: now + i }) as Entry)
    change(made, [])
    count(id)
    say(`${made.length} ${made.length === 1 ? 'meal' : 'meals'} logged`, () => change([], made.map((e) => e.id)))
  }
  const row = (id: string, title: string, m: Pick<Food, 'text' | 'items'> & { time?: string }, detail: string, open?: () => void) => (
    <div key={id} className="card mb-2 flex items-stretch overflow-hidden">
      <button disabled={!open} onClick={open} className="press-row flex min-h-[62px] min-w-0 flex-1 items-center gap-2 py-2 pl-4 pr-2 text-left">
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{title}</span><span className="block truncate text-[13px] leading-[18px] text-mute">{detail}</span></span>{open && <ChevronRight size={17} className="shrink-0 text-mute" aria-hidden />}
      </button>
      <button aria-label={`Add ${title}`} onClick={() => { tick(12); log(again(m, day, Date.now())); count(id) }} className="press grid w-14 shrink-0 place-items-center">
        <span className={`grid size-9 place-items-center rounded-full ${added[id] ? 'bg-hot/25 text-[15px] font-bold text-fg' : 'bg-hot text-black'}`}>{added[id] ? added[id] : <Plus size={20} strokeWidth={2.75} />}</span></button>
    </div>
  )
  return (
    <Screen title={`Add to ${relDay(day, today).replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase())}`}>
      <Title>Saved meals</Title>
      {meals.map((m) => row(m.id, m.name, m, aboutMeal(m.items), () => { tick(); nav.push({ name: 'meal', id: m.id }) }))}
      {!meals.length && <Empty>None yet. Open any meal you’ve logged and choose “Save meal”. You can then log it here, or by typing its name.</Empty>}
      {often.length > 0 && <><Title>Often logged</Title>{often.map(({ meal: m, times }) => row(m.id, describe(m, today).title, { ...m, time: undefined }, `${aboutMeal(m.items)}, ${times} times`))}</>}
      {before.map(({ day: d, meals: list }) => (
        <section key={d}>
          <Title aside={<button className={small} onClick={() => { tick(12); addAll(d, list) }}>{added[d] ? 'Added. Add again' : 'Add all'}</button>}>{relDay(d, today)}</Title>
          {list.map((m) => row(m.id, describe(m, today).title, m, `${m.time ? `${m.time}, ` : ''}${aboutMeal(m.items)}`))}
        </section>
      ))}
    </Screen>
  )
}

export function MealPage({ id }: { id: string }) {
  const { meals } = useStore()
  const nav = useNav()
  const meal = meals.find((m) => m.id === id)
  const [name, setName] = useState(meal?.name ?? '')
  const [text, setText] = useState(meal?.text ?? '')
  if (!meal) return <Screen title="Saved meal"><Empty>This meal was deleted.</Empty></Screen>
  // Only read again when the line changed, so a saved meal keeps its numbers.
  const read = text.trim() === meal.text ? undefined : parse(text, Date.now(), 'food')?.draft
  const items = text.trim() === meal.text ? meal.items : read?.kind === 'food' ? read.items : []
  const clash = meals.some((m) => m.id !== id && m.name.toLowerCase() === name.trim().toLowerCase())
  const changed = name.trim() !== meal.name || text.trim() !== meal.text
  const unknown = items.filter((i) => !i.known).map((i) => i.name)
  const save = () => { setMeals(meals.map((m) => (m.id === id ? { ...m, name: name.trim(), text: text.trim(), items } : m))); nav.pop() }
  return (
    <Screen title="Saved meal" footer={<Button className="w-full" disabled={!changed || !name.trim() || clash || !items.length} onClick={save}>Save</Button>}>
      <Title>Name</Title>
      <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Name" enterKeyHint="done" autoComplete="off" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <p className="pt-1.5 text-[13px] text-mute">{clash ? 'Another meal already has this name.' : `Type “${name.trim().toLowerCase() || 'its name'}” to log it.`}</p>
      <Title>What’s in it</Title>
      <input className={field} value={text} onChange={(e) => setText(e.target.value)} aria-label="What’s in it" enterKeyHint="done" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <p className="pt-1.5 text-[13px] text-mute">{items.length ? `${aboutMeal(items)}.` : 'Write what you’d type to log it, like “2 eggs, 100g oats”.'}{unknown.length > 0 && ` No data for ${unknown.join(', ')}.`}</p>
      <Danger solid className="mt-8 w-full" sure="Tap again to delete" onClick={() => { nav.pop(); setMeals(meals.filter((m) => m.id !== id)) }}>Delete saved meal</Danger>
      <p className="pt-2 text-[13px] text-mute">What you logged with it stays.</p>
    </Screen>
  )
}
