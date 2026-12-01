// Phone widths. The width matches mobile.css; the hooks read it so the pages can change order and scrolling there.
import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react'

export const NARROW_QUERY = '(max-width: 760px)'
const mq = typeof window !== 'undefined' ? window.matchMedia(NARROW_QUERY) : undefined

export const isNarrow = () => !!mq?.matches

/** true on a phone-wide window, updated when the window changes */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (on) => { mq?.addEventListener('change', on); return () => mq?.removeEventListener('change', on) },
    isNarrow,
    () => false,
  )
}

/** On a phone the card stands above its list: choosing another item (`key`) brings the card's top (and the step links
 * above it) to the top of the screen, and holds it there while the card's texts load. On a
 * wide window only a card that does not stick and whose top has gone above the window is brought back (stepping on
 * from its bottom).
 * The first draw keeps the page where it is. */
export function useCardIntoView(ref: RefObject<HTMLElement | null>, key: string) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const el = ref.current
    if (!el) return
    if (!isNarrow()) {
      if (el.getBoundingClientRect().top < 0 && getComputedStyle(el).position !== 'sticky') el.scrollIntoView({ block: 'start' })
      return
    }
    // On a phone the card's top (its upper step links) goes to the top of the screen. The new card's texts can load a
    // moment later and grow it; until they settle (or the reader touches the page) the top is held where it is.
    el.scrollIntoView({ block: 'start' })
    let held = true
    const stop = () => { held = false }
    const ro = new ResizeObserver(() => { if (held) el.scrollIntoView({ block: 'start' }) })
    ro.observe(el)
    const opts = { passive: true, once: true } as const
    window.addEventListener('touchstart', stop, opts)
    window.addEventListener('wheel', stop, opts)
    window.addEventListener('keydown', stop, opts)
    const timer = setTimeout(stop, 1500)
    return () => { stop(); ro.disconnect(); clearTimeout(timer); window.removeEventListener('touchstart', stop); window.removeEventListener('wheel', stop); window.removeEventListener('keydown', stop) }
  }, [ref, key])
}
