import type { Day } from '../lib/time'
import type { Entry, Targets } from '../lib/types'

export type ViewProps = {
  entries: Entry[]; targets: Targets; today: Day
  /** Id of the entry that was just logged, for the landing flash. */
  latest: string | null
  onOpen: (e: Entry) => void
  onDelete: (e: Entry) => void
}
