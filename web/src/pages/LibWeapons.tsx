// Allogenes, "My weapons": the player's weapons with a search (name, who wears it, tags), weapon type, rarity, tag and
// worn-or-free filters, a sort (rarity, level, refinement, name, date) and the player's tags on each card.
import { useMemo, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import type { LibWeapon, Library as Lib } from '../core/library/types'
import weaponsJson from '../data/weapons.json'
import { imgUrl, Tile } from '../app/icons'
import { CardBg, weaponCard } from '../app/namecards'
import { liveTag, tagPass, useArtTags } from '../app/artTags'
import { matches, remember, remembered, SearchBox, SortSelect, WeaponTypeFilter, type SortOption } from './LibTools'
import { TagFilter, TagManager, TagPills } from './LibTags'
import { onCard } from './LibChars'

const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number; weaponType: string }>
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }

type SortKey = 'rarity' | 'level' | 'ref' | 'name' | 'date'
type Owner = '' | 'used' | 'free'
const downFirst = (k: SortKey) => k !== 'name'

export function LibWeapons({ lang, lib, save, onEdit, onNew }: { lang: Lang; lib: Lib; save: (l: Lib) => Promise<void>; onEdit: (w: LibWeapon) => void; onNew: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const tags = useArtTags()
  const tagById = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags])
  const [q, setQ] = useState('')
  const [wt, setWt] = useState<string | null>(() => remembered('weapons.wt', null))
  const [rar, setRar] = useState<number>(() => remembered('weapons.rarity', 0))
  const [tag0, setTag] = useState<string>(() => remembered('weapons.tag', ''))
  // a removed tag filters nothing (artTags.ts liveTag)
  const tag = liveTag(tag0, tags)
  const [owner, setOwner] = useState<Owner>(() => remembered('weapons.owner', ''))
  const [sort, setSort] = useState<SortKey>(() => remembered('weapons.sort', 'rarity'))
  const [down, setDown] = useState<boolean>(() => remembered('weapons.down', true))
  const [manage, setManage] = useState(false)
  const options: SortOption<SortKey>[] = [
    { key: 'rarity', label: t('By rarity', 'По редкости') }, { key: 'level', label: t('By level', 'По уровню') },
    { key: 'ref', label: t('By refinement', 'По пробуждению') }, { key: 'name', label: t('By name', 'По названию') }, { key: 'date', label: t('By date', 'По дате') },
  ]
  // who wears each weapon ("As in the game" builds)
  const ownerOf = useMemo(() => { const m = new Map<string, string>(); for (const b of lib.builds) if (b.ingame && b.weaponId) m.set(b.weaponId, b.charKey); return m }, [lib])
  const all = useMemo(() => lib.weapons.filter((w) => !w.gone && weapons[w.key]), [lib])
  const shown = useMemo(() => {
    const name = (w: LibWeapon) => weapons[w.key].name[lang]
    const cmp = (a: LibWeapon, b: LibWeapon): number => {
      const byName = name(a).localeCompare(name(b), lang)
      if (sort === 'name') return byName
      if (sort === 'level') return a.level - b.level || weapons[a.key].rarity - weapons[b.key].rarity || -byName
      if (sort === 'ref') return a.refinement - b.refinement || weapons[a.key].rarity - weapons[b.key].rarity || -byName
      if (sort === 'date') return a.updatedAt - b.updatedAt || -byName
      return weapons[a.key].rarity - weapons[b.key].rarity || a.level - b.level || -byName
    }
    return all.filter((w) => {
      const x = weapons[w.key], who = ownerOf.get(w.id)
      const whoName = who && known(who) ? getCharacter(who).name : undefined
      return (!wt || x.weaponType === wt) && (!rar || x.rarity === rar) && tagPass(tag, w.tags) && (!owner || (owner === 'used') === !!who)
        && matches(q, [x.name.en, x.name.ru, whoName?.en, whoName?.ru, ...(w.tags ?? []).map((id) => tagById.get(id)?.name)])
    }).sort((a, b) => (down ? -cmp(a, b) : cmp(a, b)))
  }, [all, ownerOf, q, wt, rar, tag, owner, sort, down, lang, tagById])
  const pickSort = (k: SortKey) => { setSort(k); setDown(downFirst(k)); remember('weapons.sort', k); remember('weapons.down', downFirst(k)) }
  const resetFilters = () => { setQ(''); setWt(null); setRar(0); setTag(''); setOwner(''); remember('weapons.wt', null); remember('weapons.rarity', 0); remember('weapons.tag', ''); remember('weapons.owner', '') }
  return (
    <>
      {all.length > 0 && (
        <div className="lib-tools">
          <SearchBox value={q} onChange={setQ} placeholder={t('Name, character, tag', 'Название, персонаж, тег')} />
          <WeaponTypeFilter lang={lang} value={wt} onChange={(w) => { setWt(w); remember('weapons.wt', w) }} />
          <select className="art-pick" aria-label={t('Rarity', 'Редкость')} value={rar} onChange={(e) => { const v = Number(e.target.value); setRar(v); remember('weapons.rarity', v) }}>
            <option value={0}>{t('Any rarity', 'Любая редкость')}</option>{[5, 4, 3].map((r) => <option key={r} value={r}>{'★'.repeat(r)}</option>)}
          </select>
          <TagFilter lang={lang} tags={tags} value={tag} onChange={(v) => { setTag(v); remember('weapons.tag', v) }} />
          <select className="art-pick" aria-label={t('Worn', 'Надето')} value={owner} onChange={(e) => { const v = e.target.value as Owner; setOwner(v); remember('weapons.owner', v) }}>
            <option value="">{t('Worn or not', 'Надето или нет')}</option><option value="used">{t('On a character', 'На персонаже')}</option><option value="free">{t('Free', 'Свободно')}</option>
          </select>
          <span className="bar-gap" />
          <SortSelect lang={lang} options={options} value={sort} onChange={pickSort} down={down} onDown={(d) => { setDown(d); remember('weapons.down', d) }} />
          <button className="ghost on-dark" onClick={() => setManage(true)}>{t('Tags', 'Теги')}</button>
        </div>
      )}
      {!shown.length && all.length > 0 && <p className="lib-none">{t('Nothing found', 'Ничего не нашлось')} <button className="small ghost on-dark" onClick={resetFilters}>{t('Reset the filters', 'Сбросить фильтры')}</button></p>}
      <div className="lib-grid">
        {shown.map((w) => {
          const x = weapons[w.key], who = ownerOf.get(w.id)
          return (
            <article key={w.id} {...onCard(weaponCard(w.key), 'edit')} tabIndex={0} onClick={() => onEdit(w)} onKeyDown={(e) => e.key === 'Enter' && onEdit(w)}>
              <CardBg id={weaponCard(w.key)} />
              <Tile src={imgUrl('w', w.key)} rarity={x.rarity} size={84} />
              <div className="lib-main">
                <h3>{x.name[lang]}</h3>
                <span className={`stars r${x.rarity}`}>{'★'.repeat(x.rarity)}</span>
                <p>{t('Lv.', 'Ур.')} {w.level} · R{w.refinement}</p>
                <TagPills ids={w.tags} tagById={tagById} max={3} />
              </div>
              <div className="lib-gear">{who && known(who) && <img className="side" src={imgUrl('s', who)} alt="" width={36} height={36} title={getCharacter(who).name[lang]} />}</div>
            </article>
          )
        })}
        <button className="lib-add" onClick={onNew}><span className="plus" aria-hidden="true">+</span>{t('Add a weapon', 'Добавить оружие')}</button>
      </div>
      {manage && <TagManager lang={lang} lib={lib} save={save} tags={tags} onClose={() => setManage(false)} />}
    </>
  )
}
