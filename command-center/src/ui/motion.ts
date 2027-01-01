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
