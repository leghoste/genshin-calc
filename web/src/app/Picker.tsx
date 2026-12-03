import { useEffect, useMemo, useRef, useState } from 'react'
import { useBackdropClose } from './backdrop'
import index from '../data/characterIndex.json'
import type { Lang } from '../core/engine/types'
import { KITS } from '../core/kits'
import { tr } from './i18n'
import { GameElement, imgUrl } from './icons'
import { useLibrary } from './useLibrary'
import { useNarrow } from './narrow'
import { loadMeta, saveMeta } from '../core/library/store'
import type { Build, LibChar } from '../core/library/types'
import { siteKey } from '../core/library/good'
import weaponsJson from '../data/weapons.json'
import { charTags, hasTag, TAG_IDS, TAGS, tagIcon, type TagId } from './charTags'

const weaponNames = weaponsJson as unknown as Record<string, { name: Record<Lang, string> }>

const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] as const
const WEAPONS = ['sword', 'claymore', 'polearm', 'bow', 'catalyst'] as const
type Entry = (typeof index)[number]

export function Picker({ lang, taken, onPick, onPickBuild, onPickLibChar, onClose }: {
  lang: Lang
  taken: string[]
  onPick: (key: string) => void
  /** a build of the player's own library (the "Mine" tab) */
  onPickBuild: (b: Build) => void
  /** a library character with no build yet: their level, constellation and talents, gear on the KQM standard */
  onPickLibChar: (c: LibChar) => void
  onClose: () => void
}) {
  // General: any character on the KQM standard; Mine: the player's own builds (Allogenes). The tab last used is kept.
  const { lib } = useLibrary()
  const [tab, setTab] = useState<'general' | 'mine'>('general')
  useEffect(() => { loadMeta().then((m) => { if (m.settings.slotDefault === 'mine') setTab('mine') }, () => {}) }, [])
  const pickTab = (k: 'general' | 'mine') => { setTab(k); loadMeta().then((m) => saveMeta({ settings: { ...m.settings, slotDefault: k } }), () => {}) }
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(null)
  const [wt, setWt] = useState<string | null>(null)
  const [tag, setTag] = useState<TagId | null>(null)
  // on a phone the three rows of filters fold under one button
  const narrow = useNarrow()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const active = [ele, wt, tag].filter(Boolean).length
  const input = useRef<HTMLInputElement>(null)
  const backdrop = useBackdropClose(onClose)
  useEffect(() => {
    input.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return (index as Entry[])
      .filter((c) => !ele || c.element === ele)
      .filter((c) => !wt || c.weaponType === wt)
      .filter((c) => !tag || hasTag(c.key, tag))
      .filter((c) => !ql || c.name.en.toLowerCase().includes(ql) || c.name.ru.toLowerCase().includes(ql))
      // modelled characters first, then by rarity and name
      .sort((a, b) => Number(!!KITS[b.key]) - Number(!!KITS[a.key]) || b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang))
  }, [q, ele, wt, tag, lang])

  return (
    <div className="picker-backdrop" {...backdrop}>
      <div className="picker" role="dialog" aria-label={tr(lang, 'pickCharacter')}>
        <div className="picker-head">
          <h2>{tr(lang, 'pickCharacter')}</h2>
          <div className="tabs picker-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'general'} className={tab === 'general' ? 'on' : ''} onClick={() => pickTab('general')}>{t('All', 'Все')}</button>
            <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => pickTab('mine')}>{t('Mine', 'Мои')}{lib ? ` ${lib.builds.length}` : ''}</button>
          </div>
          <input ref={input} className="picker-search" placeholder={tr(lang, 'search')} value={q} onChange={(e) => setQ(e.target.value)} />
          {narrow && <button className={`picker-filters-btn ${filtersOpen || active ? 'on' : ''}`} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>{t('Filters', 'Фильтры')}{active ? ` · ${active}` : ''}</button>}
          {(!narrow || filtersOpen) && (<>
          <div className="filter" role="group" aria-label="Element">
            {ELEMENTS.map((e) => (
              <button key={e} className={`filter-btn ele-${e} ${ele === e ? 'on' : ''}`} aria-label={e} aria-pressed={ele === e} onClick={() => setEle(ele === e ? null : e)}>
                <GameElement element={e} size={26} />
              </button>
            ))}
          </div>
          <div className="filter" role="group" aria-label={tr(lang, 'weaponType')}>
            {WEAPONS.map((w) => (
              <button key={w} className={`filter-btn ${wt === w ? 'on' : ''}`} aria-label={w} aria-pressed={wt === w} onClick={() => setWt(wt === w ? null : w)}>
                <img src={imgUrl('ui', w)} alt="" width={24} height={24} />
              </button>
            ))}
          </div>
          <div className="filter" role="group" aria-label={t('Kit groups', 'Группы')}>
            {TAG_IDS.map((id) => (
              <button key={id} className={`filter-btn ${tag === id ? 'on' : ''}`} aria-label={TAGS[id].name[lang]} title={TAGS[id].name[lang]} aria-pressed={tag === id} onClick={() => setTag(tag === id ? null : id)}>
                <img src={tagIcon(TAGS[id].icon)} alt="" width={28} height={28} />
              </button>
            ))}
          </div>
          </>)}
          <button className="x" onClick={onClose} aria-label={tr(lang, 'close')} title={tr(lang, 'close')}>✕</button>
        </div>
        {tab === 'mine' ? (
          <div className="picker-grid">
            {(lib?.builds ?? []).filter((b) => (index as Entry[]).some((c) => c.key === b.charKey))
              .filter((b) => { const c = (index as Entry[]).find((x) => x.key === b.charKey)!; const ql = q.trim().toLowerCase(); return (!ele || c.element === ele) && (!wt || c.weaponType === wt) && (!tag || hasTag(c.key, tag)) && (!ql || c.name.en.toLowerCase().includes(ql) || c.name.ru.toLowerCase().includes(ql)) })
              .map((b) => {
                const c = (index as Entry[]).find((x) => x.key === b.charKey)!
                const w = b.weaponId ? lib!.weapons.find((x) => x.id === b.weaponId) : undefined
                return (
                  <button key={b.id} className={`pick r${c.rarity}`} disabled={taken.includes(c.key)} onClick={() => onPickBuild(b)}
                    title={`${c.name[lang]}: ${b.name || (b.ingame ? t('as in the game', 'как в игре') : '')}${w ? ` · ${weaponNames[w.key]?.name[lang] ?? ''}` : ''}`}>
                    <span className="pick-art">
                      <img src={imgUrl('c', c.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                      <span className="pick-ele"><GameElement element={c.element} size={20} /></span>
                <PickTags lang={lang} id={c.key} />
                    </span>
                    <span className="pick-name">{c.name[lang]}<small className="pick-build">{b.name || (b.ingame ? t('as in the game', 'как в игре') : '')}</small></span>
                  </button>
                )
              })}
            {/* library characters without a build (added by hand, or a build removed) */}
            {(lib?.chars ?? []).filter((ch) => !ch.gone && !lib!.builds.some((b) => b.charId === ch.id)).map((ch) => ({ ch, c: (index as Entry[]).find((x) => x.key === siteKey(ch)) }))
              .filter(({ c }) => { if (!c) return false; const ql = q.trim().toLowerCase(); return (!ele || c.element === ele) && (!wt || c.weaponType === wt) && (!tag || hasTag(c.key, tag)) && (!ql || c.name.en.toLowerCase().includes(ql) || c.name.ru.toLowerCase().includes(ql)) })
              .map(({ ch, c }) => (
                <button key={ch.id} className={`pick r${c!.rarity}`} disabled={taken.includes(c!.key)} onClick={() => onPickLibChar(ch)}
                  title={`${c!.name[lang]}: ${t('no build yet: gear on the KQM standard', 'сборки пока нет: экипировка по стандарту KQM')}`}>
                  <span className="pick-art">
                    <img src={imgUrl('c', c!.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                    <span className="pick-ele"><GameElement element={c!.element} size={20} /></span>
                    <PickTags lang={lang} id={c!.key} />
                  </span>
                  <span className="pick-name">{c!.name[lang]}<small className="pick-build">{t('no build', 'без сборки')} · {t('Lv.', 'Ур.')} {ch.level}</small></span>
                </button>
              ))}
            {lib && !lib.builds.length && !lib.chars.length && (
              <p className="empty-note">{t('Nothing of your own yet. ', 'Своего пока ничего нет. ')}<a href="#/library">{t('Import your account (GOOD or Akasha) into Allogenes', 'Импортируй аккаунт (GOOD или Akasha) в «Аллогены»')}</a></p>
            )}
          </div>
        ) : (
        <div className="picker-grid">
          {list.map((c) => (
            <button
              key={c.key}
              className={`pick r${c.rarity} ${KITS[c.key] ? (KITS[c.key].unverified ? 'unverified' : '') : 'nokit'}`}
              disabled={taken.includes(c.key)}
              onClick={() => onPick(c.key)}
              title={KITS[c.key] ? (KITS[c.key].unverified ? tr(lang, 'unverifiedKit') : undefined) : tr(lang, 'noKit')}
            >
              <span className="pick-art">
                <img src={imgUrl('c', c.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                <span className="pick-ele"><GameElement element={c.element} size={20} /></span>
                <PickTags lang={lang} id={c.key} />
                {KITS[c.key]?.unverified && <span className="pick-flag">?</span>}
              </span>
              <span className="pick-name">{c.name[lang]}</span>
            </button>
          ))}
          {!list.length && <p className="empty-note">{tr(lang, 'nothingFound')}</p>}
        </div>
        )}
      </div>
    </div>
  )
}

/** the character's kit groups as small game icons in the tile's upper right corner (the element is in the left one) */
export function PickTags({ lang, id }: { lang: Lang; id: string }) {
  const tags = charTags(id)
  if (!tags.length) return null
  return <span className="pick-tags">{tags.map((g) => <img key={g.id} src={g.icon} alt={g.name[lang]} title={g.name[lang]} width={21} height={21} />)}</span>
}
