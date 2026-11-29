import { useEffect, useMemo, useRef, useState } from 'react'
import index from '../data/characterIndex.json'
import type { Lang } from '../core/engine/types'
import { KITS } from '../core/kits'
import { tr } from './i18n'

const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] as const
type Entry = (typeof index)[number]

export function Picker({ lang, taken, onPick, onClose }: {
  lang: Lang
  taken: string[]
  onPick: (key: string) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return (index as Entry[])
      .filter((c) => !c.key.startsWith('Traveler') || c.key === 'Traveler')
      .filter((c) => !ele || c.element === ele)
      .filter((c) => !ql || c.name.en.toLowerCase().includes(ql) || c.name.ru.toLowerCase().includes(ql))
      // modelled characters first, then by rarity and name
      .sort((a, b) => Number(!!KITS[b.key]) - Number(!!KITS[a.key]) || b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang))
  }, [q, ele, lang])

  return (
    <div className="picker-backdrop" onClick={onClose}>
      <div className="picker" role="dialog" aria-label={tr(lang, 'pickCharacter')} onClick={(e) => e.stopPropagation()}>
        <div className="picker-head">
          <input ref={input} className="picker-search" placeholder={tr(lang, 'search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="ele-filter">
            <button className={!ele ? 'on' : ''} onClick={() => setEle(null)}>{tr(lang, 'all')}</button>
            {ELEMENTS.map((e) => (
              <button key={e} className={`ele-dot ele-${e} ${ele === e ? 'on' : ''}`} aria-label={e} onClick={() => setEle(ele === e ? null : e)} />
            ))}
          </div>
          <button className="ghost" onClick={onClose}>{tr(lang, 'close')}</button>
        </div>
        <div className="picker-grid">
          {list.map((c) => (
            <button
              key={c.key}
              className={`pick ele-${c.element} r${c.rarity} ${KITS[c.key] ? (KITS[c.key].unverified ? 'unverified' : '') : 'nokit'}`}
              disabled={taken.includes(c.key)}
              onClick={() => onPick(c.key)}
              title={KITS[c.key] ? (KITS[c.key].unverified ? tr(lang, 'unverifiedKit') : undefined) : tr(lang, 'noKit')}
            >
              <span className="pick-initial">{c.name[lang].slice(0, 1)}</span>
              <span className="pick-name">{c.name[lang]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
