const OUT = 320

/** Staggers the first rows of a page while it opens. Rows that appear later, such as search results, stay calm. */
export function enter(list: HTMLElement) {
  list.classList.add('enter')
  setTimeout(() => list.classList.remove('enter'), 800)
}

/**
 * Leaves a picture of the top page behind, so the page itself can go at once, whatever happens to its data.
 * Going back slides the picture out. When another page replaces this one, it lies still underneath.
 */
export function ghost(app: HTMLElement | null, slide: boolean) {
  const page = [...app?.querySelectorAll<HTMLElement>(':scope > .page:not(.page-out, .page-still)') ?? []].at(-1)
  if (!page) return
  const copy = page.cloneNode(true) as HTMLElement
  copy.classList.add(slide ? 'page-out' : 'page-still')
  copy.ariaHidden = 'true'
  copy.querySelector('[role=dialog]')?.removeAttribute('role')
  app!.append(copy)
  // Scroll positions and typed text aren't part of a copy.
  const parts = (el: HTMLElement) => el.querySelectorAll<HTMLInputElement>('.overflow-y-auto, .strip, input')
  const from = parts(page)
  parts(copy).forEach((el, i) => {
    el.scrollTop = from[i].scrollTop
    el.scrollLeft = from[i].scrollLeft
    if (el.tagName === 'INPUT') el.value = from[i].value
  })
  setTimeout(() => copy.remove(), slide ? OUT : 450)
}

/* The curve and time of a swipe, so a tap feels like the same movement. */
const SLIDE = { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

/**
 * Plays the move to a tapped tab, after the track already stands there: the old page leaves to one side
 * while the new one comes in from the other, as if they were neighbours. What is on screen trails in
 * slightly, row by row. Only transforms move, so nothing is laid out or drawn again on the way.
 * The result ends it at once.
 */
export function slideTabs(track: HTMLElement, from: number, to: number, done: () => void) {
  const [old, page] = [track.children[from], track.children[to]] as HTMLElement[]
  const way = Math.sign(to - from)
  const all: Animation[] = []
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) all.push(page.animate({ opacity: [0, 1] }, 200))
  else {
    const box = page.getBoundingClientRect()
    const rows = [...page.children].flatMap((el) => (el.classList.contains('grid') ? [...el.children] : [el]))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > box.top && r.top < box.bottom }).slice(0, 10)
    const x = (a: string, b: string) => ({ transform: [`translateX(${a})`, `translateX(${b})`] })
    all.push(
      old.animate(x(`${(to - from) * 100}%`, `${(to - from - way) * 100}%`), SLIDE),
      page.animate(x(`${way * 100}%`, '0'), SLIDE),
      ...rows.map((el, i) => el.animate(x(`${way * (16 + i * 14)}px`, '0'), { ...SLIDE, duration: 480 })),
    )
  }
  let over = false
  const end = () => {
    if (over) return
    over = true
    all.forEach((a) => a.cancel())
    done()
  }
  void Promise.all(all.map((a) => a.finished)).then(end, () => {})
  return end
}
