import type { Day } from '../lib/time'
import type { Draft, Entry, Targets } from '../lib/types'

export type ViewProps = {
  entries: Entry[]; targets: Targets; today: Day
  /** Id of the entry that was just logged, for the landing flash. */
  latest: string | null
  onOpen: (e: Entry) => void
  onDelete: (e: Entry) => void
  onLog: (d: Draft) => void
  /** Puts text in the input and opens the keyboard. */
  onType: (text: string) => void
  onTab: (i: number) => void
}
