// Links to the previous and next item of a list (glossary articles, enemies), in the look of the Atlas's step buttons.
// Under the card; on a phone also above it, so a long card needs no scrolling to step on.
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
