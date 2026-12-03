// Closing modal windows by a click outside (Max, 2026-12-03): every modal's backdrop takes these props.
import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** how far outside the window a click has to land to close it, so a slightly missed click on its edge does nothing */
export const DEAD_ZONE = 10

/** Props for a modal's backdrop (the window is its first child): a click well outside the window closes it. The press
 * has to start outside too, so a text selection or a drag from inside that ends on the backdrop keeps the window open.
 * A window that holds a form being edited (an element with data-keep) stays and only gives a short nudge. */
export function useBackdropClose(onClose: () => void) {
  const down = useRef(false)
  const outside = (e: MouseEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return false
    const win = e.currentTarget.firstElementChild
    if (!win) return true
    const r = win.getBoundingClientRect()
    return e.clientX < r.left - DEAD_ZONE || e.clientX > r.right + DEAD_ZONE || e.clientY < r.top - DEAD_ZONE || e.clientY > r.bottom + DEAD_ZONE
  }
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { down.current = e.button === 0 && outside(e) },
    onClick: (e: MouseEvent<HTMLElement>) => {
      const go = down.current && outside(e)
      down.current = false
      if (!go) return
      const win = e.currentTarget.firstElementChild as HTMLElement | null
      if (win?.querySelector('[data-keep]')) {
        win.classList.remove('nudge')
        void win.offsetWidth // restart the animation
        win.classList.add('nudge')
        return
      }
      onClose()
    },
  }
}

/** A link that opens a window first (the Discord one, app/DiscordRedirect.tsx): a plain click opens the window; a click
 * with a modifier key or the middle button keeps the browser's own way of opening the link. */
export const askFirst = (open: () => void) => (e: MouseEvent) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  open()
}
