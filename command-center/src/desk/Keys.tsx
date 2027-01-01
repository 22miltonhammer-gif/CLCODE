import { Screen, Title } from '../training/ui'
import { MOD } from './Shell'

const LIST: [string, [string[], string][]][] = [
  ['Anywhere', [[['/'], 'Log something'], [[MOD, 'K'], 'Search'], [['1'], 'Today'], [['2'], 'Nutrition'], [['3'], 'Agenda'], [['4'], 'Matrix'], [['5'], 'Training']]],
  ['Start something', [[['N'], 'New event'], [['M'], 'Add a meal'], [['F'], 'Focus timer'], [['W'], 'Weekly review'], [['?'], 'This list']]],
  ['In a window', [[['Esc'], 'Close, or go back one page'], [['↑', '↓'], 'Move through search results'], [['Enter'], 'Open the marked one']]],
]
export const Keys = () => (
  <Screen title="Shortcuts">
    {LIST.map(([title, rows]) => (
      <section key={title}>
        <Title>{title}</Title>
        <dl className="card px-4 py-1">{rows.map(([keys, what]) => (
          <div key={what} className="flex min-h-11 items-center justify-between border-t border-line first:border-0"><dt>{what}</dt><dd className="flex gap-1">{keys.map((k) => <kbd key={k}>{k}</kbd>)}</dd></div>
        ))}</dl>
      </section>
    ))}
    <p className="pt-4 text-[14px] text-mute">In the Agenda you can drag across an empty stretch to plan something there, and drag an event to move it. In Customize you can drag widgets into place.</p>
  </Screen>
)
