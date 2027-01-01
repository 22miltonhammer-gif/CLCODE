import type { ReactNode } from 'react'
import { Body, MusclePage, Progress } from './Body'
import { ExercisePage, Library, NewExercise } from './Library'
import { History, Quick, SessionPage } from './Log'
import { PlanPage } from './Plan'
import { Player, Summary } from './Player'
import type { Route } from './ui'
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
    case 'customize': return <Customize />
    case 'addWidget': return <AddWidget />
    case 'widget': return <WidgetPage key={r.id} id={r.id} />
  }
}

/** Pages opened from the Training tab. Lower ones stay mounted, so going back finds them as they were. */
export const Screens = ({ stack }: { stack: Route[] }) => stack.map((r, i) => (
  <div key={`${i} ${r.name}`} className="page absolute inset-0 z-20" inert={i < stack.length - 1}>{page(r)}</div>
))
