import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'

const ROW = 16, GAP = 12

/** Gives every child of a .desk-grid as many rows as its content needs. Looks again after each render and when the width changes. */
export function useMasonry(grid: RefObject<HTMLElement | null>, on: boolean) {
  const [, again] = useState(0)
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const items = [...el.children] as HTMLElement[]
    if (!on) return items.forEach((i) => { i.style.gridRowEnd = '' })
    if (!el.offsetWidth) return
    for (const i of items) Object.assign(i.style, { gridRowEnd: 'span 1', alignSelf: 'start' })
    const tall = items.map((i) => i.offsetHeight)
    items.forEach((i, k) => Object.assign(i.style, { gridRowEnd: `span ${Math.max(1, Math.ceil((tall[k] + GAP) / (ROW + GAP)))}`, alignSelf: '' }))
  })
  useEffect(() => {
    if (!on || !grid.current) return
    let width = grid.current.offsetWidth
    const watch = new ResizeObserver(() => {
      const w = grid.current?.offsetWidth ?? 0
      if (w !== width) { width = w; again((n) => n + 1) }
    })
    watch.observe(grid.current)
    void document.fonts?.ready.then(() => again((n) => n + 1))
    return () => watch.disconnect()
  }, [grid, on])
}
