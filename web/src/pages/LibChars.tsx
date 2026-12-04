// Allogenes, "My characters": the player's characters with a search, element and weapon type filters and a sort
// (level, constellation, name, element, rarity, date).
import { useMemo, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { siteKey } from '../core/library/good'
import type { LibChar, Library as Lib } from '../core/library/types'
import weaponsJson from '../data/weapons.json'
import { ArtifactIcon, GameElement, imgUrl, TalentIcon, Tile } from '../app/icons'
import { CardBg, cardTone, toneStyle } from '../app/namecards'
import { EleFilter, ELEMENTS, matches, remember, remembered, SearchBox, SortSelect, WeaponTypeFilter, type SortOption } from './LibTools'

const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number }>
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }
/** the site key of a library character (the Traveler: the element of their newest build, else Anemo) */
export const keyOf = (lib: Lib, c: LibChar) => (c.key === 'Traveler' ? lib.builds.find((b) => b.charId === c.id)?.charKey ?? siteKey(c) : c.key)
/** a card that lies on a namecard: its class and its frame's tone */
export const onCard = (id?: string, extra = '') => ({ className: `lib-card ${extra} ${cardTone(id) ? 'on-card' : ''}`, style: toneStyle(id) })

type SortKey = 'level' | 'cons' | 'name' | 'element' | 'rarity' | 'date'
const downFirst = (k: SortKey) => !['name', 'element'].includes(k)

export function LibChars({ lang, lib, onEdit, onNew }: { lang: Lang; lib: Lib; onEdit: (c: LibChar) => void; onNew: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(() => remembered('chars.ele', null))
  const [wt, setWt] = useState<string | null>(() => remembered('chars.wt', null))
  const [sort, setSort] = useState<SortKey>(() => remembered('chars.sort', 'level'))
  const [down, setDown] = useState<boolean>(() => remembered('chars.down', true))
  const options: SortOption<SortKey>[] = [
    { key: 'level', label: t('By level', 'По уровню') }, { key: 'cons', label: t('By constellation', 'По созвездию') },
    { key: 'rarity', label: t('By rarity', 'По редкости') }, { key: 'element', label: t('By element', 'По элементу') },
    { key: 'name', label: t('By name', 'По имени') }, { key: 'date', label: t('By date', 'По дате') },
  ]
  const all = useMemo(() => lib.chars.filter((c) => !c.gone).map((ch) => ({ ch, key: keyOf(lib, ch) })).filter((x) => known(x.key)), [lib])
  const shown = useMemo(() => {
    const name = (k: string) => getCharacter(k).name[lang]
    const cmp = (a: (typeof all)[number], b: (typeof all)[number]): number => {
      const ca = getCharacter(a.key), cb = getCharacter(b.key)
      const byName = name(a.key).localeCompare(name(b.key), lang)
      if (sort === 'name') return byName
      if (sort === 'element') return ELEMENTS.indexOf(ca.element as never) - ELEMENTS.indexOf(cb.element as never) || -byName
      if (sort === 'rarity') return ca.rarity - cb.rarity || a.ch.level - b.ch.level || -byName
      if (sort === 'cons') return a.ch.constellation - b.ch.constellation || a.ch.level - b.ch.level || -byName
      if (sort === 'date') return a.ch.updatedAt - b.ch.updatedAt || -byName
      return a.ch.level - b.ch.level || ca.rarity - cb.rarity || -byName
    }
    return all.filter(({ key }) => { const c = getCharacter(key); return (!ele || c.element === ele) && (!wt || c.weaponType === wt) && matches(q, [c.name.en, c.name.ru]) })
      .sort((a, b) => (down ? -cmp(a, b) : cmp(a, b)))
  }, [all, q, ele, wt, sort, down, lang])
  const pickSort = (k: SortKey) => { setSort(k); setDown(downFirst(k)); remember('chars.sort', k); remember('chars.down', downFirst(k)) }
  return (
    <>
      {all.length > 0 && (
        <div className="lib-tools">
          <SearchBox value={q} onChange={setQ} placeholder={t('Name', 'Имя')} />
          <EleFilter lang={lang} value={ele} onChange={(e) => { setEle(e); remember('chars.ele', e) }} />
          <WeaponTypeFilter lang={lang} value={wt} onChange={(w) => { setWt(w); remember('chars.wt', w) }} />
          <span className="bar-gap" />
          <SortSelect lang={lang} options={options} value={sort} onChange={pickSort} down={down} onDown={(d) => { setDown(d); remember('chars.down', d) }} />
        </div>
      )}
      {!shown.length && all.length > 0 && <p className="lib-none">{t('Nothing found', 'Ничего не нашлось')} <button className="small ghost on-dark" onClick={() => { setQ(''); setEle(null); setWt(null); remember('chars.ele', null); remember('chars.wt', null) }}>{t('Reset the filters', 'Сбросить фильтры')}</button></p>}
      <div className="lib-grid">
        {shown.map(({ ch, key }) => {
          const c = getCharacter(key)
          const b = lib.builds.find((x) => x.ingame && x.charId === ch.id)
          const w = b?.weaponId ? lib.weapons.find((x) => x.id === b.weaponId) : undefined
          const set = b && Object.values(b.arts).map((id) => lib.arts.find((a) => a.id === id)?.setKey).find(Boolean)
          return (
            <article key={ch.id} {...onCard(key, 'edit')} tabIndex={0} onClick={() => onEdit(ch)} onKeyDown={(e) => e.key === 'Enter' && onEdit(ch)}>
              <CardBg id={key} />
              <Tile src={imgUrl('c', key)} rarity={c.rarity} size={84} />
              <div className="lib-main">
                <h3><GameElement element={c.element} size={18} /> {c.name[lang]}</h3>
                <p>{t('Lv.', 'Ур.')} {ch.level} · C{ch.constellation}</p>
                <div className="lib-talents">
                  {(['auto', 'skill', 'burst'] as const).map((k) => <span key={k}><TalentIcon char={key} cell={k} weaponType={c.weaponType} size={24} element={c.element} />{ch.talent[k]}</span>)}
                </div>
              </div>
              <div className="lib-gear">
                {w && weapons[w.key] && <Tile src={imgUrl('w', w.key)} rarity={weapons[w.key].rarity} size={40} />}
                {set && <span className="tile r5" style={{ width: 40, height: 40 }}><ArtifactIcon set={set} size={40} /></span>}
              </div>
            </article>
          )
        })}
        <button className="lib-add" onClick={onNew}><span className="plus" aria-hidden="true">+</span>{t('Add a character', 'Добавить персонажа')}</button>
      </div>
    </>
  )
}
