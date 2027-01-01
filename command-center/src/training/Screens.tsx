import type { ReactNode } from 'react'
import { Body, MusclePage, Progress } from './Body'
import { ExercisePage, Library, NewExercise } from './Library'
import { History, Quick, SessionPage } from './Log'
import { PlanPage } from './Plan'
import { Player, Summary } from './Player'
import { Level, type Route } from './ui'
import { Keys } from '../desk/Keys'
import { AccountPage } from '../extras/Account'
import { FocusPage } from '../extras/Focus'
import { MealPage, MealsPage } from '../extras/Meals'
import { MoodPage } from '../extras/Mood'
import { NewEvent } from '../extras/NewEvent'
import { ReviewPage } from '../extras/Review'
import { SearchPage } from '../extras/Search'
import { EditHabit, HabitPage } from '../habits/Habits'
import { WeightGoalPage } from '../views/Weight'
import { AddWidget, Customize, WidgetPage } from '../widgets/Customize'
import { EditWorkout, Setup, WorkoutPage, Workouts } from './Workouts'

function page(r: Route): ReactNode {
  switch (r.name) {
    case 'setup': return <Setup />
    case 'player': return <Player />
    case 'quick': return <Quick exercise={r.exercise} />
    case 'history': return <History />
    case 'body': return <Body />
    case 'progress': return <Progress />
    case 'plan': return <PlanPage />
    case 'library': return <Library {...r} />
    case 'exercise': return <ExercisePage key={r.id} id={r.id} />
    case 'newExercise': return <NewExercise {...r} />
    case 'workouts': return <Workouts />
    case 'workout': return <WorkoutPage {...r} />
    case 'editWorkout': return <EditWorkout workout={r.workout} />
    case 'session': return <SessionPage id={r.id} />
    case 'summary': return <Summary id={r.id} />
    case 'muscle': return <MusclePage muscle={r.muscle} />
    case 'habit': return <HabitPage id={r.id} />
    case 'editHabit': return <EditHabit id={r.id} />
    case 'weightGoal': return <WeightGoalPage />
    case 'meals': return <MealsPage day={r.day} />
    case 'meal': return <MealPage id={r.id} />
    case 'search': return <SearchPage />
    case 'review': return <ReviewPage week={r.week} />
    case 'focus': return <FocusPage topic={r.topic} />
    case 'mood': return <MoodPage />
    case 'newEvent': return <NewEvent {...r} />
    case 'keys': return <Keys />
    case 'account': return <AccountPage reset={r.reset} />
    case 'customize': return <Customize />
    case 'addWidget': return <AddWidget />
    case 'widget': return <WidgetPage key={r.id} id={r.id} />
  }
}

/* On a computer these would be lost by a click that missed the window. */
const KEEP = new Set<Route['name']>(['editWorkout', 'newExercise', 'editHabit', 'setup', 'player', 'newEvent', 'account'])
/** These need more room than the others. */
const BIG = new Set<Route['name']>(['customize', 'addWidget', 'review'])

/** These are as tall as what's in them. */
const FIT = new Set<Route['name']>(['newEvent', 'focus', 'meal', 'keys', 'weightGoal', 'mood', 'account'])

/** Pages opened over the tabs. Lower ones stay mounted, so going back finds them as they were. `under` is set while a sheet covers them. */
export const Screens = ({ stack, under }: { stack: Route[]; under: boolean }) => stack.map((r, i) => (
  <div key={`${i} ${r.name}`} className="page absolute inset-0 z-20" data-size={BIG.has(r.name) ? 'big' : FIT.has(r.name) ? 'fit' : undefined} data-top={i === stack.length - 1 || undefined} inert={i < stack.length - 1 || under}
    onClick={(e) => { if (e.target === e.currentTarget && !KEEP.has(r.name)) e.currentTarget.querySelector<HTMLElement>('[aria-label=Back]')?.click() }}>
    <Level value={i}>{page(r)}</Level>
  </div>
))
