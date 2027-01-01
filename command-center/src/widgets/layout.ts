import { getState, setDeskWidgets, setWidgets, useStore } from '../lib/store'
import { isWide, useWide } from '../lib/wide'
import { DEFAULT_DESK, DEFAULT_WIDGETS, type Widget } from './model'

/* Phone and computer each have a Today page of their own. These pick the one on this screen. */

export const widgetsNow = () => (isWide() ? getState().deskWidgets ?? DEFAULT_DESK : getState().widgets)
export const saveWidgets = (list: Widget[]) => (isWide() ? setDeskWidgets(list) : setWidgets(list))
export const resetWidgets = () => (isWide() ? setDeskWidgets(null) : setWidgets(DEFAULT_WIDGETS))
export function useWidgets() {
  const { widgets, deskWidgets } = useStore()
  return useWide() ? deskWidgets ?? DEFAULT_DESK : widgets
}
