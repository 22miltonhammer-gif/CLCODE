import type { Day } from '../lib/time'
import type { Entry } from '../lib/types'
import { describe, KIND } from './kit'
import { SwipeRow } from './SwipeRow'

export function EntryRow({ entry, today, time, land, note, onOpen, onDelete }: {
  entry: Entry; today: Day; time: string; land?: boolean; note?: string; onOpen: () => void; onDelete: () => void
}) {
  const { Icon, label } = KIND[entry.kind]
  const { title, detail } = describe(entry, today)
  return (
    <SwipeRow onDelete={onDelete}>
      <button onClick={onOpen} className={`press-row flex min-h-[62px] w-full items-center gap-3 px-3 py-2 text-left ${land ? 'land' : ''}`}>
        <span className="w-10 shrink-0 text-[14px] font-semibold text-soft">{time}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          {(note ?? detail) && <span className="block truncate text-[13px] leading-[18px] text-mute">{note ?? detail}</span>}
        </span>
        <span className="flex h-6 shrink-0 items-center gap-1 rounded-full bg-hot/15 px-2 text-[12px] font-semibold text-hot-text">
          <Icon size={12} strokeWidth={2.5} aria-hidden /> {label}
        </span>
      </button>
    </SwipeRow>
  )
}
