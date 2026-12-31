import type { Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { describe, KIND } from './kit'
import { SwipeRow } from './SwipeRow'

export function EntryRow({ entry, today, time, land, note, onOpen, onDelete }: {
  entry: Entry; today: Day; time: string; land?: boolean; note?: string; onOpen: () => void; onDelete: () => void
}) {
  const { Icon, color, label } = KIND[entry.kind]
  const { title, detail } = describe(entry, today)
  return (
    <SwipeRow onDelete={onDelete}>
      <button onClick={onOpen} className={`press-row flex min-h-12 w-full items-center gap-2.5 px-3 py-1.5 text-left ${land ? 'land' : ''}`}>
        <span className="num w-10 shrink-0 text-[12px] text-mute">{time}</span>
        <Icon size={16} className={`shrink-0 ${color}`} aria-label={label} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          {(note ?? detail) && <span className="block truncate text-[13px] leading-[17px] text-mute">{note ?? detail}</span>}
        </span>
      </button>
    </SwipeRow>
  )
}
