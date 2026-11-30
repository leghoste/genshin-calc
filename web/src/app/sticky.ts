// A side panel that stays in view without a scrollbar of its own. While it fits the window it sticks under the top
// edge. When it is taller than the window it travels with the page: scrolling down it moves up until its bottom
// reaches the window's bottom and stays there; scrolling up it moves down until its top is back under the top edge.
// Only the panel's sticky `top` changes (no layout of anything else).
import { useEffect, type RefObject } from 'react'

const GAP = 12

export function useStickyBoth(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let top = GAP, last = window.scrollY
    const apply = (dy: number) => {
      const min = Math.min(GAP, window.innerHeight - el.offsetHeight - GAP)
      top = Math.max(min, Math.min(GAP, top - dy))
      el.style.top = `${top}px`
    }
    const onScroll = () => { const y = window.scrollY; apply(y - last); last = y }
    const onSize = () => apply(0)
    apply(0)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onSize)
    const ro = new ResizeObserver(onSize)
    ro.observe(el)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onSize); ro.disconnect() }
  }, [ref])
}
