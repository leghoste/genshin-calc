// The site's sections. The calculator keeps its state in the URL hash as before ("#<state>"); every other section
// has a hash route "#/<id>". To add a section: add it here and render it in pages/index.tsx.
import type { Lang } from '../core/engine/types'

export const PAGES = [
  { id: 'calc', name: { en: 'Calculator', ru: 'Калькулятор' } },
  { id: 'library', name: { en: 'Library', ru: 'Библиотека' } },
  { id: 'atlas', name: { en: 'Atlas', ru: 'Атлас' } },
  { id: 'enemies', name: { en: 'Enemies', ru: 'Противники' } },
  { id: 'glossary', name: { en: 'Glossary', ru: 'Глоссарий' } },
] as const satisfies readonly { id: string; name: Record<Lang, string> }[]

export type PageId = (typeof PAGES)[number]['id']

/** the section a hash points at; anything that is not a "#/<id>" route is the calculator (its state) */
export function pageFromHash(hash: string): PageId {
  const m = /^#\/([a-z]+)/.exec(hash)
  return (PAGES.find((p) => p.id === m?.[1])?.id ?? 'calc') as PageId
}
export const isRoute = (hash: string) => hash.startsWith('#/')
