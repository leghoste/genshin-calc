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

/** On a phone the card stands above its list: choosing another item (`key`) brings the card's top into view.
 * The first draw keeps the page where it is. */
export function useCardIntoView(ref: RefObject<HTMLElement | null>, key: string) {
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (isNarrow()) ref.current?.scrollIntoView({ block: 'start' })
  }, [ref, key])
}
