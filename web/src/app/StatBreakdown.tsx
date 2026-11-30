// What a stat is made of, shown when the pointer (or keyboard focus) is on it. A stat's parts are a plain list, so any
// screen can feed it: today the Atlas card gives base and ascension; a personal character can add weapon, artifacts
// and buffs later without the tooltip changing.
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Lang } from '../core/engine/types'
import { fmtStat, STAT_LABEL } from './i18n'

export type StatSource = 'base' | 'everyone' | 'ascension' | 'weapon' | 'artifacts' | 'set' | 'buffs' | 'other'
export interface StatPart { source: StatSource; v: number; /** a name to show instead of the source's (a weapon, a buff) */ label?: string }

const SOURCE: Record<StatSource, Record<Lang, string>> = {
  base: { en: 'Base', ru: 'Базовое' }, everyone: { en: 'Every character has', ru: 'Есть у каждого персонажа' },
  ascension: { en: 'From ascension', ru: 'От возвышения' }, weapon: { en: 'Weapon', ru: 'Оружие' },
  artifacts: { en: 'Artifacts', ru: 'Артефакты' }, set: { en: 'Set bonus', ru: 'Бонус сета' }, buffs: { en: 'Buffs', ru: 'Баффы' }, other: { en: 'Other', ru: 'Прочее' },
}
/** a part's amount in the stat's own unit, with a decimal where it has one (115.2, 19.2%) */
const fmtPart = (k: string, v: number, lang: Lang) =>
  k.endsWith('_') ? fmtStat(k, v, lang) : (Math.round(v * 10) / 10).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 1 })

/** wraps a stat's row: hovering or focusing it shows the stat's full name, its total and its parts */
export function WithBreakdown({ stat, total, parts, lang, className, children }: {
  stat: string
  total: number
  parts: StatPart[]
  lang: Lang
  className?: string
  children: ReactNode
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const show = (el: Element) => { const r = el.getBoundingClientRect(); setAt({ x: Math.min(r.left, window.innerWidth - 270), y: r.bottom + 6 }) }
  return (
    <div className={className} tabIndex={0} onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={() => setAt(null)} onFocus={(e) => show(e.currentTarget)} onBlur={() => setAt(null)}>
      {children}
      {at && createPortal(
        <div className="stat-tip" role="tooltip" style={{ left: at.x, top: at.y }}>
          <b>{STAT_LABEL[stat]?.[lang] ?? stat}<span>{fmtStat(stat, total, lang)}</span></b>
          {parts.filter((p) => p.v).map((p, i) => <p key={i}>{p.label ?? SOURCE[p.source][lang]}<span>{fmtPart(stat, p.v, lang)}</span></p>)}
        </div>,
        document.body,
      )}
    </div>
  )
}
