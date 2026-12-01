// Links to the previous and next item of a list (glossary articles, enemies), in the look of the Atlas's step buttons.
// Under the card; on a phone also above it, so a long card needs no scrolling to step on.
import { useEffect } from 'react'
import type { Lang } from '../core/engine/types'

export interface StepItem { href: string; label: string }

export function StepLinks({ prev, next, pos, lang }: { prev?: StepItem; next?: StepItem; /** "3 / 18" */ pos: string; lang: Lang }) {
  if (!prev && !next) return null
  return (
    <nav className="acard-step links" aria-label={lang === 'ru' ? 'Предыдущий и следующий' : 'Previous and next'}>
      {prev ? <a href={prev.href}><span aria-hidden="true">←</span> {prev.label}</a> : <i />}
      <span>{pos}</span>
      {next ? <a href={next.href}>{next.label} <span aria-hidden="true">→</span></a> : <i />}
    </nav>
  )
}

/** the neighbours of `cur` in `items` (round the ends, as the Atlas does) */
export function neighbours<T>(items: T[], at: number): { prev?: T; next?: T } {
  if (at < 0 || items.length < 2) return {}
  return { prev: items[(at - 1 + items.length) % items.length], next: items[(at + 1) % items.length] }
}

/** where the arrow keys already mean something: typing, a slider or a list widget, or a box that scrolls sideways */
function arrowsTaken(target: EventTarget | null): boolean {
  if (!(target instanceof Element) || target === document.body || target === document.documentElement) return false
  if (target.closest('input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="spinbutton"], [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="tablist"], [role="radiogroup"], [role="grid"]')) return true
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
  }
  return false
}

/** ← and → on the keyboard step to the previous and next item, as in the Atlas. Call it once per page (StepLinks can
 *  show twice, above and under the card). Nothing happens with a modifier key held or where the arrows are taken. */
export function useStepKeys(prev?: StepItem, next?: StepItem) {
  const p = prev?.href, n = next?.href
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return
      const to = e.key === 'ArrowLeft' ? p : e.key === 'ArrowRight' ? n : undefined
      if (!to || arrowsTaken(e.target)) return
      e.preventDefault()
      location.hash = to
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p, n])
}
