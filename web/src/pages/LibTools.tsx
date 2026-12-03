// The tool row over an Allogenes list (builds, teams): a search field, element buttons, a sort choice with its
// direction. Small pieces, so the other lists of the page can take the ones they need.
import type { Lang } from '../core/engine/types'
import { GameElement } from '../app/icons'
import './libLists.css'

export const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] as const

const t = (lang: Lang, en: string, ru: string) => (lang === 'ru' ? ru : en)

/** text that matches a search: every word of the query is found somewhere in the item's words */
export function matches(query: string, words: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase().replace(/ё/g, 'е')
  if (!q) return true
  const hay = words.filter(Boolean).join(' ').toLowerCase().replace(/ё/g, 'е')
  return q.split(/\s+/).every((w) => hay.includes(w))
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input type="search" className="picker-search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
}

export function EleFilter({ value, onChange, lang }: { value: string | null; onChange: (e: string | null) => void; lang: Lang }) {
  return (
    <div className="filter" role="group" aria-label={t(lang, 'Element', 'Элемент')}>
      {ELEMENTS.map((e) => (
        <button key={e} className={`filter-btn ele-${e} ${value === e ? 'on' : ''}`} aria-label={e} aria-pressed={value === e} onClick={() => onChange(value === e ? null : e)}>
          <GameElement element={e} size={24} />
        </button>
      ))}
    </div>
  )
}

export interface SortOption<K extends string> { key: K; label: string }

/** the sort key and its direction; `down` = largest / newest / Я first */
export function SortSelect<K extends string>({ lang, options, value, onChange, down, onDown }: {
  lang: Lang; options: SortOption<K>[]; value: K; onChange: (k: K) => void; down: boolean; onDown: (d: boolean) => void
}) {
  const dirLabel = t(lang, down ? 'Descending' : 'Ascending', down ? 'По убыванию' : 'По возрастанию')
  return (
    <div className="lib-sort">
      <select aria-label={t(lang, 'Sort', 'Сортировка')} value={value} onChange={(e) => onChange(e.target.value as K)}>
        {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
      <button className="lib-dir" aria-label={dirLabel} title={dirLabel} onClick={() => onDown(!down)}>{down ? '↓' : '↑'}</button>
    </div>
  )
}

/** a remembered choice of a list (search is not kept; sort and filters are, per list) */
export function remembered<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(`lib.${key}`); return v === null ? fallback : (JSON.parse(v) as T) } catch { return fallback }
}
export function remember(key: string, v: unknown) {
  try { localStorage.setItem(`lib.${key}`, JSON.stringify(v)) } catch { /* private mode */ }
}
