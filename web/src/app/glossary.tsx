// The glossary's data (data/glossary.json, built by tools/glossary) and the small pieces other sections use to point
// into it: GlossLink wraps anything clickable (an enemy's RES tile, an ability chip) and opens a popover with the
// entry's name and short text and a link to the full article, so the page under it stays where it is.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import data from '../data/glossary.json'
import type { Lang } from '../core/engine/types'
import { byLook } from './icons'
import { isNarrow } from './narrow'
import { Sheet } from './Sheet'

type L10n = Record<Lang, string>
export interface GlossTerm {
  id: string
  category: string
  level: 1 | 2 | 3
  parent?: string
  children?: string[]
  enemies?: string[]
  name: L10n
  official?: Lang[]
  aka?: Partial<Record<Lang, string[]>>
  short: L10n
  body?: L10n
  formula?: { tex: string; texRu?: string; where?: L10n }
  example?: { title: L10n; steps: Record<Lang, string[]> }
  facts?: ({ source?: string } & L10n)[]
  see?: string[]
  seeFrom?: string[]
  sources?: string[]
  status?: 'verified' | 'partial' | 'unverified'
  /** why the entry is not fully verified; in both languages where the page shows it */
  note?: string | L10n
}
export interface GlossCategory { id: string; name: L10n; parent?: string; level?: number }
interface EnemyIndex {
  abilities: Record<string, string>
  shield: string
  res: { default: string; negative: string; high: string; highFrom: number; immune: string; states: string }
  byEnemy: Record<string, string[]>
}
const D = data as unknown as {
  levels: Record<string, L10n>; categories: GlossCategory[]; sources: Record<string, { kind: string; title: string; url?: string }>
  startHere: string[]; enemyIndex: EnemyIndex; terms: GlossTerm[]; checked: string
}
export const GLOSSARY = D
const BY_ID = new Map(D.terms.map((t) => [t.id, t]))
export const glossTerm = (id?: string) => (id ? BY_ID.get(id) : undefined)

/** the entry behind an enemy's RES tile */
export function resEntry(value: number | 'immune'): string {
  const r = D.enemyIndex.res
  return value === 'immune' ? r.immune : value < 0 ? r.negative : value >= r.highFrom ? r.high : r.default
}
/** the entry behind an ability chip (by its English label), and behind a shield chip of a given enemy */
export const abilityEntry = (labelEn: string) => D.enemyIndex.abilities[labelEn]
export function shieldEntry(enemyKey: string): string {
  const own = (D.enemyIndex.byEnemy[enemyKey] ?? []).find((id) => ['enemy-shields', 'ward-types'].includes(BY_ID.get(id)?.parent ?? ''))
  return own ?? D.enemyIndex.shield
}
export const enemyEntries = (enemyKey: string) => (D.enemyIndex.byEnemy[enemyKey] ?? []).map((id) => BY_ID.get(id)).filter(Boolean) as GlossTerm[]
export const STATES_ENTRY = D.enemyIndex.res.states

/** `[[id]]` and `[[id|text]]` links **bold** and *emphasis* inside a line of an entry's text */
export function inline(text0: string, lang: Lang, onOpen?: (id: string) => void): ReactNode[] {
  // the Traveler's words in the Russian texts follow the chosen look: {F#Путешественница}{M#Путешественник}
  const text = byLook(text0)
  const out: ReactNode[] = []
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g
  let last = 0
  for (let m; (m = re.exec(text)); ) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[3]) out.push(<b key={out.length}>{m[3]}</b>)
    else if (m[4]) out.push(<em key={out.length}>{m[4]}</em>)
    else {
      const t = BY_ID.get(m[1])
      out.push(t
        ? <a key={out.length} href={`#/glossary/${t.id}`} onClick={onOpen ? (e) => { e.preventDefault(); onOpen(t.id) } : undefined}>{m[2] ?? t.name[lang]}</a>
        : (m[2] ?? m[1]))
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Anything that explains itself: a click opens the entry's short text next to it, with a link to the article. */
export function GlossLink({ id, lang, className, title, children }: { id?: string; lang: Lang; className?: string; title?: string; children: ReactNode }) {
  const t = glossTerm(id)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!at || isNarrow()) return
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.gloss-pop')) setAt(null) }
    const t0 = setTimeout(() => { document.addEventListener('pointerdown', close); document.addEventListener('keydown', close); window.addEventListener('scroll', close, true) }, 0)
    return () => { clearTimeout(t0); document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); window.removeEventListener('scroll', close, true) }
  }, [at])
  if (!t) return <span className={className} title={title}>{children}</span>
  const open = () => {
    const r = ref.current!.getBoundingClientRect()
    const below = window.innerHeight - r.bottom > 190
    setAt({ x: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 348)), y: below ? r.bottom + 6 : Math.max(8, r.top - 186) })
  }
  return (
    <>
      <button ref={ref} type="button" className={`gloss-link ${className ?? ''}`} title={title ?? t.name[lang]} aria-haspopup="dialog" onClick={() => (at ? setAt(null) : open())}>{children}</button>
      {at && isNarrow() && (
        <Sheet onClose={() => setAt(null)} label={t.name[lang]} className="gloss-sheet" title={<b>{t.name[lang]}</b>}
          foot={<a className="btn" href={`#/glossary/${t.id}`} onClick={(e) => { e.preventDefault(); location.replace(`#/glossary/${t.id}`); setAt(null) }}>{lang === 'ru' ? 'Статья в глоссарии' : 'Open in the glossary'}</a>}>
          <p>{inline(t.short[lang], lang)}</p>
        </Sheet>
      )}
      {at && !isNarrow() && createPortal(
        <div className="gloss-pop" role="dialog" aria-label={t.name[lang]} style={{ left: at.x, top: at.y }}>
          <b>{t.name[lang]}</b>
          <p>{inline(t.short[lang], lang)}</p>
          <a href={`#/glossary/${t.id}`}>{lang === 'ru' ? 'Статья в глоссарии' : 'Open in the glossary'}</a>
        </div>,
        document.body,
      )}
    </>
  )
}
