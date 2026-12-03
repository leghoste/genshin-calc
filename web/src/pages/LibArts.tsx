// Allogenes, "My artifacts" (Max's layout, 2026-12-03): each piece on its set's namecard (app/setCards.ts) with a large
// icon; the slot or the player's own name and the level, the set, the main stat with its value; the substats as four
// chips, a stat icon and the value (flat stats outlined, percentages filled) with a dot per roll (core/library/rolls.ts);
// the faces of the builds that use the piece (up to three, more behind a tall button that opens the list). Over the
// list: search, filters (slot, set, main stat, tag, in a build or free), a sort (level, CV, rarity, set, slot, name,
// date, any substat), grouping, cards or a table, and a choosing mode that puts tags on many pieces at once.
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { SLOTS, type ArtTag, type Build, type LibArt, type Library as Lib, type Slot } from '../core/library/types'
import { critValue } from '../core/library/build'
import { rollsOf } from '../core/library/rolls'
import artifactStats from '../data/artifactStats.json'
import setsJson from '../data/artifactSets.json'
import { ArtifactIcon, imgUrl, SlotIcon, StatIcon } from '../app/icons'
import { STAT_LABEL } from '../app/i18n'
import { CardBg, cardTone, toneStyle } from '../app/namecards'
import { setCard } from '../app/setCards'
import { addTag, removeTag, TAG_PALETTE, updateTag, useArtTags } from '../app/artTags'
import { useBackdropClose } from '../app/backdrop'
import { buildTitle } from './LibBuilds'
import { matches, remember, remembered, SearchBox, SortSelect, type SortOption } from './LibTools'
import './libArts.css'

const sets = setsJson as unknown as Record<string, { name: Record<Lang, string>; rarities: number[] }>
const MAIN = (artifactStats as unknown as { main: Record<string, Record<string, number[]>> }).main
const known = (k: string) => { try { getCharacter(k); return true } catch { return false } }

export const SLOT_NAME: Record<Slot, Record<Lang, string>> = { flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' } }
/** the substats a piece can have, in the table's column order */
const SUBS = ['critRate_', 'critDMG_', 'atk_', 'hp_', 'def_', 'eleMas', 'enerRech_', 'atk', 'hp', 'def'] as const
const SUB_SHORT: Record<string, Record<Lang, string>> = {
  critRate_: { en: 'CR', ru: 'КШ' }, critDMG_: { en: 'CD', ru: 'КУ' }, atk_: { en: 'ATK%', ru: 'Атк%' }, hp_: { en: 'HP%', ru: 'HP%' }, def_: { en: 'DEF%', ru: 'Защ%' },
  eleMas: { en: 'EM', ru: 'МС' }, enerRech_: { en: 'ER', ru: 'ВЭ' }, atk: { en: 'ATK', ru: 'Атк' }, hp: { en: 'HP', ru: 'HP' }, def: { en: 'DEF', ru: 'Защ' },
}

type SortKey = 'level' | 'cv' | 'rarity' | 'set' | 'slot' | 'name' | 'date' | `sub:${string}`
type Group = 'none' | 'set' | 'slot' | 'main' | 'tag' | 'owner'
type Owner = '' | 'used' | 'free'
const downFirst = (k: SortKey) => !['set', 'slot', 'name'].includes(k)

/** a substat in GOOD units as the game writes it: a tenth for percentages, whole for flat stats */
const fmtSub = (k: string, v: number) => (k.endsWith('_') ? `${v.toFixed(1)}%` : `${Math.round(v)}`)
/** a piece's main stat at its level (the data is in fractions) */
export function mainValue(a: LibArt): number { return MAIN[String(a.rarity)]?.[a.mainStatKey]?.[a.level] ?? 0 }
const fmtMain = (a: LibArt) => { const v = mainValue(a); return a.mainStatKey.endsWith('_') ? `${(v * 100).toFixed(1)}%` : `${Math.round(v)}` }
const fmtCv = (v: number, lang: Lang) => v.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: 1 })

export function LibArts({ lang, lib, save, onEdit, onNew, onOpenBuild }: {
  lang: Lang; lib: Lib; save: (l: Lib) => Promise<void>; onEdit: (a: LibArt) => void; onNew: () => void; onOpenBuild: (b: Build) => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const tags = useArtTags()
  const [q, setQ] = useState('')
  const [slot, setSlot] = useState<Slot | null>(() => remembered('arts.slot', null))
  const [set, setSet] = useState<string>(() => remembered('arts.set', ''))
  const [main, setMain] = useState<string>(() => remembered('arts.main', ''))
  const [tag, setTag] = useState<string>(() => remembered('arts.tag', ''))
  const [owner, setOwner] = useState<Owner>(() => remembered('arts.owner', ''))
  const [sort, setSort] = useState<SortKey>(() => remembered('arts.sort', 'level'))
  const [down, setDown] = useState<boolean>(() => remembered('arts.down', true))
  const [group, setGroup] = useState<Group>(() => remembered('arts.group', 'none'))
  const [view, setView] = useState<'cards' | 'list'>(() => remembered('arts.view', 'cards'))
  const [limit, setLimit] = useState(120)
  const [choosing, setChoosing] = useState(false)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [manage, setManage] = useState(false)
  const keep = <T,>(key: string, f: (v: T) => void) => (v: T) => { f(v); remember(`arts.${key}`, v); setLimit(120) }

  const arts = useMemo(() => lib.arts.filter((a) => !a.gone), [lib])
  // the builds each piece is in (every build, not only the in-game ones)
  const usedBy = useMemo(() => {
    const m = new Map<string, Build[]>()
    for (const b of lib.builds) if (known(b.charKey)) for (const id of Object.values(b.arts)) if (id) m.set(id, [...(m.get(id) ?? []), b])
    return m
  }, [lib])
  const cvOf = useMemo(() => new Map(arts.map((a) => [a.id, critValue(a)])), [arts])
  const tagById = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags])
  const setsHere = useMemo(() => [...new Set(arts.map((a) => a.setKey))].filter((k) => sets[k]).sort((a, b) => sets[a].name[lang].localeCompare(sets[b].name[lang], lang)), [arts, lang])
  const mainsHere = useMemo(() => [...new Set(arts.filter((a) => !slot || a.slotKey === slot).map((a) => a.mainStatKey))], [arts, slot])

  const title = (a: LibArt) => a.name || SLOT_NAME[a.slotKey][lang]
  const shown = useMemo(() => {
    const words = (a: LibArt) => [a.name, SLOT_NAME[a.slotKey].en, SLOT_NAME[a.slotKey].ru, sets[a.setKey]?.name.en, sets[a.setKey]?.name.ru, STAT_LABEL[a.mainStatKey]?.en, STAT_LABEL[a.mainStatKey]?.ru,
      ...(a.tags ?? []).map((id) => tagById.get(id)?.name), ...(usedBy.get(a.id) ?? []).flatMap((b) => [getCharacter(b.charKey).name.en, getCharacter(b.charKey).name.ru, b.name])]
    const subOf = (a: LibArt, k: string) => a.substats.find((s) => s.key === k)?.value ?? 0
    const byName = (a: LibArt, b: LibArt) => title(a).localeCompare(title(b), lang)
    const cmp = (a: LibArt, b: LibArt): number => {
      if (sort === 'level') return a.level - b.level || a.rarity - b.rarity || (cvOf.get(a.id) ?? 0) - (cvOf.get(b.id) ?? 0)
      if (sort === 'cv') return (cvOf.get(a.id) ?? 0) - (cvOf.get(b.id) ?? 0)
      if (sort === 'rarity') return a.rarity - b.rarity || a.level - b.level
      if (sort === 'set') return (sets[a.setKey]?.name[lang] ?? a.setKey).localeCompare(sets[b.setKey]?.name[lang] ?? b.setKey, lang) || SLOTS.indexOf(a.slotKey) - SLOTS.indexOf(b.slotKey)
      if (sort === 'slot') return SLOTS.indexOf(a.slotKey) - SLOTS.indexOf(b.slotKey) || byName(a, b)
      if (sort === 'name') return byName(a, b)
      if (sort === 'date') return a.updatedAt - b.updatedAt
      return subOf(a, sort.slice(4)) - subOf(b, sort.slice(4)) || (cvOf.get(a.id) ?? 0) - (cvOf.get(b.id) ?? 0)
    }
    const list = arts.filter((a) => (!slot || a.slotKey === slot) && (!set || a.setKey === set) && (!main || a.mainStatKey === main) && (!tag || a.tags?.includes(tag))
      && (!owner || (owner === 'used') === usedBy.has(a.id)) && matches(q, words(a)))
    return list.sort((a, b) => (down ? -cmp(a, b) : cmp(a, b)))
  }, [arts, slot, set, main, tag, owner, q, sort, down, lang, usedBy, cvOf, tagById])

  // the groups, in the order of their first piece; a piece with two tags shows under both
  const groups = useMemo((): [string, string, LibArt[]][] => {
    if (group === 'none') return [['', '', shown]]
    const out = new Map<string, [string, LibArt[]]>()
    const put = (k: string, label: string, a: LibArt) => { const g = out.get(k); if (g) g[1].push(a); else out.set(k, [label, [a]]) }
    for (const a of shown) {
      if (group === 'set') put(a.setKey, sets[a.setKey]?.name[lang] ?? a.setKey, a)
      else if (group === 'slot') put(a.slotKey, SLOT_NAME[a.slotKey][lang], a)
      else if (group === 'main') put(a.mainStatKey, STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey, a)
      else if (group === 'owner') { const bs = usedBy.get(a.id); if (!bs) put('~free', t('In no build', 'Ни в одной сборке'), a); else for (const c of new Set(bs.map((b) => b.charKey))) put(c, getCharacter(c).name[lang], a) }
      else { const ts = (a.tags ?? []).filter((id) => tagById.has(id)); if (!ts.length) put('~none', t('No tags', 'Без тегов'), a); else for (const id of ts) put(id, tagById.get(id)!.name, a) }
    }
    const order = group === 'slot' ? (k: string) => SLOTS.indexOf(k as Slot) : null
    return [...out.entries()].sort((a, b) => (order ? order(a[0]) - order(b[0]) : Number(a[0].startsWith('~')) - Number(b[0].startsWith('~')))).map(([k, [label, xs]]) => [k, label, xs])
  }, [shown, group, lang, usedBy, tagById])

  const options: SortOption<SortKey>[] = [
    { key: 'level', label: t('By level', 'По уровню') }, { key: 'cv', label: t('Crit Value (CV)', 'Критмасса (КМ)') },
    { key: 'rarity', label: t('By rarity', 'По редкости') }, { key: 'set', label: t('By set', 'По сету') }, { key: 'slot', label: t('By slot', 'По слоту') },
    { key: 'name', label: t('By name', 'По названию') }, { key: 'date', label: t('By date', 'По дате') },
    ...SUBS.map((k) => ({ key: `sub:${k}` as SortKey, label: `${t('Substat', 'Саб')}: ${STAT_LABEL[k]?.[lang] ?? k}` })),
  ]
  const pickSort = (k: SortKey) => { setSort(k); setDown(downFirst(k)); remember('arts.sort', k); remember('arts.down', downFirst(k)) }
  const sortBy = (k: SortKey) => (sort === k ? (setDown(!down), remember('arts.down', !down)) : pickSort(k))
  const toggle = (id: string) => setChosen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const open = (a: LibArt) => (choosing ? toggle(a.id) : onEdit(a))
  const anyFilter = !!(slot || set || main || tag || owner || q)
  let count = 0

  return (
    <>
      <div className="lib-tools art-tools art-filters">
        <SearchBox value={q} onChange={setQ} placeholder={t('Name, set, stat, tag, character', 'Название, сет, стат, тег, персонаж')} />
        <div className="filter art-slots" role="group" aria-label={t('Slot', 'Слот')}>
          {SLOTS.map((s) => <button key={s} className={`filter-btn ${slot === s ? 'on' : ''}`} aria-pressed={slot === s} title={SLOT_NAME[s][lang]} onClick={() => keep<Slot | null>('slot', setSlot)(slot === s ? null : s)}><SlotIcon slot={s} size={24} /></button>)}
        </div>
        <select className="art-pick" aria-label={t('Set', 'Сет')} value={set} onChange={(e) => keep('set', setSet)(e.target.value)}>
          <option value="">{t('All sets', 'Все сеты')}</option>{setsHere.map((k) => <option key={k} value={k}>{sets[k].name[lang]}</option>)}
        </select>
        <select className="art-pick" aria-label={t('Main stat', 'Основной стат')} value={main} onChange={(e) => keep('main', setMain)(e.target.value)}>
          <option value="">{t('Any main stat', 'Любой основной')}</option>{mainsHere.map((k) => <option key={k} value={k}>{STAT_LABEL[k]?.[lang] ?? k}</option>)}
        </select>
        <select className="art-pick" aria-label={t('Tag', 'Тег')} value={tag} onChange={(e) => keep('tag', setTag)(e.target.value)}>
          <option value="">{t('Any tag', 'Любой тег')}</option>{tags.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <select className="art-pick" aria-label={t('Builds', 'Сборки')} value={owner} onChange={(e) => keep<Owner>('owner', setOwner)(e.target.value as Owner)}>
          <option value="">{t('In builds or not', 'В сборках и нет')}</option><option value="used">{t('In a build', 'В сборке')}</option><option value="free">{t('In no build', 'Ни в одной сборке')}</option>
        </select>
      </div>
      <div className="lib-tools art-tools">
        <SortSelect lang={lang} options={options} value={sort} onChange={pickSort} down={down} onDown={(d) => { setDown(d); remember('arts.down', d) }} />
        <select className="art-pick" aria-label={t('Group', 'Группировка')} value={group} onChange={(e) => keep<Group>('group', setGroup)(e.target.value as Group)}>
          <option value="none">{t('No groups', 'Без групп')}</option><option value="set">{t('Group by set', 'По сетам')}</option><option value="slot">{t('Group by slot', 'По слотам')}</option>
          <option value="main">{t('Group by main stat', 'По основному стату')}</option><option value="tag">{t('Group by tag', 'По тегам')}</option><option value="owner">{t('Group by character', 'По персонажам')}</option>
        </select>
        <div className="art-view" role="group" aria-label={t('View', 'Вид')}>
          <button className={view === 'cards' ? 'on' : ''} aria-pressed={view === 'cards'} onClick={() => keep('view', setView)('cards')}>{t('Cards', 'Карточки')}</button>
          <button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => keep('view', setView)('list')}>{t('List', 'Список')}</button>
        </div>
        <span className="bar-gap" />
        {shown.length !== arts.length && <span className="art-count">{`${shown.length} / ${arts.length}`}</span>}
        {anyFilter && <button className="ghost on-dark art-reset" onClick={() => { setQ(''); for (const [k, f] of [['slot', setSlot], ['set', setSet], ['main', setMain], ['tag', setTag], ['owner', setOwner]] as const) keep<never>(k, f as (v: never) => void)((k === 'slot' ? null : '') as never) }}>{t('Reset', 'Сбросить')}</button>}
        <button className={`ghost on-dark ${choosing ? 'on' : ''}`} aria-pressed={choosing} onClick={() => { setChoosing(!choosing); setChosen(new Set()) }}>{choosing ? t('Done', 'Готово') : t('Choose', 'Выбрать')}</button>
        <button className="ghost on-dark" onClick={() => setManage(true)}>{t('Tags', 'Теги')}</button>
      </div>
      {choosing && <BulkBar lang={lang} lib={lib} save={save} tags={tags} chosen={chosen} setChosen={setChosen} shown={shown} />}
      {!shown.length && arts.length > 0 && <p className="lib-none">{t('Nothing found', 'Ничего не нашлось')}</p>}

      {groups.map(([k, label, xs]) => {
        const room = Math.max(0, limit - count)
        const part = xs.slice(0, room)
        count += part.length
        if (!part.length && group !== 'none') return null
        return (
          <Fragment key={k || 'all'}>
            {label && <h3 className="art-group">{label} <small>{xs.length}</small></h3>}
            {view === 'cards'
              ? <div className="art-grid">
                  {part.map((a) => <ArtCard key={a.id} a={a} lang={lang} cv={cvOf.get(a.id) ?? 0} builds={usedBy.get(a.id) ?? []} tagById={tagById} chosen={choosing ? chosen.has(a.id) : undefined} onOpen={() => open(a)} onBuild={onOpenBuild} />)}
                  {group === 'none' && !choosing && <button className="lib-add" onClick={onNew}><span className="plus" aria-hidden="true">+</span>{t('Add an artifact', 'Добавить артефакт')}</button>}
                </div>
              : <ArtTable lang={lang} arts={part} cvOf={cvOf} usedBy={usedBy} tagById={tagById} sort={sort} down={down} onSort={sortBy} chosen={choosing ? chosen : undefined} onOpen={open} />}
          </Fragment>
        )
      })}
      {shown.length > limit && <button className="ghost on-dark art-more" onClick={() => setLimit(limit + 240)}>{t(`Show more (${shown.length - limit} left)`, `Показать ещё (осталось ${shown.length - limit})`)}</button>}
      {view === 'list' && !choosing && <button className="lib-add art-add-row" onClick={onNew}><span className="plus" aria-hidden="true">+</span>{t('Add an artifact', 'Добавить артефакт')}</button>}
      {manage && <TagManager lang={lang} lib={lib} save={save} tags={tags} onClose={() => setManage(false)} />}
    </>
  )
}

/** a roll per dot; when another split fits too, the tooltip says what else the count could be */
function Pips({ n, alt, lang }: { n: number; alt: number[]; lang: Lang }) {
  const word = lang === 'ru' ? 'проков' : 'rolls'
  const tip = alt.length ? `${[n, ...alt].sort((a, b) => a - b).join(lang === 'ru' ? ' или ' : ' or ')} ${word}` : `${n} ${word}`
  return <span className={`art-pips ${alt.length ? 'maybe' : ''}`} title={tip} aria-label={tip}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>
}

/** a piece's tags; `max` keeps a card's title line to a few, the rest behind "+N" with their names on hover */
function TagPills({ ids, tagById, max = Infinity }: { ids?: string[]; tagById: Map<string, ArtTag>; max?: number }) {
  const xs = (ids ?? []).map((id) => tagById.get(id)).filter((x): x is ArtTag => !!x)
  if (!xs.length) return null
  const rest = xs.slice(max)
  return (
    <span className="art-tags">
      {xs.slice(0, max).map((x) => <span key={x.id} className="art-tag" style={{ '--tag': x.color } as React.CSSProperties}>{x.name}</span>)}
      {rest.length > 0 && <span className="art-tag more" title={rest.map((x) => x.name).join(', ')}>+{rest.length}</span>}
    </span>
  )
}

function ArtCard({ a, lang, cv, builds, tagById, chosen, onOpen, onBuild }: {
  a: LibArt; lang: Lang; cv: number; builds: Build[]; tagById: Map<string, ArtTag>; chosen?: boolean; onOpen: () => void; onBuild: (b: Build) => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [more, setMore] = useState(false)
  const card = setCard(a.setKey)
  const rolls = useMemo(() => rollsOf(a), [a])
  const on = !!cardTone(card)
  const faces = builds.length > 3 ? builds.slice(0, 3) : builds
  const face = (b: Build): ReactNode => (
    <button key={b.id} type="button" className="art-face" title={buildTitle(b, lang)} onClick={(e) => { e.stopPropagation(); onBuild(b) }}>
      <img src={imgUrl('s', b.charKey)} alt={getCharacter(b.charKey).name[lang]} width={40} height={40} loading="lazy" />
    </button>
  )
  return (
    <article className={`lib-card art-card ${on ? 'on-card' : ''} ${chosen ? 'chosen' : ''} ${chosen !== undefined ? 'choosing' : 'edit'}`} style={toneStyle(card)} tabIndex={0}
      onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()} aria-pressed={chosen}>
      <CardBg id={card} />
      {chosen !== undefined && <span className="art-check" aria-hidden="true">{chosen ? '✓' : ''}</span>}
      <div className="art-row">
        {on ? <span className="art-big"><ArtifactIcon set={a.setKey} slot={a.slotKey} size={96} /></span>
          : <span className={`tile r${a.rarity}`} style={{ width: 72, height: 72 }}><ArtifactIcon set={a.setKey} slot={a.slotKey} size={72} /></span>}
        <div className="art-main">
          <h3><span className="art-title">{a.name || SLOT_NAME[a.slotKey][lang]}</span> <small>+{a.level}</small>
            <TagPills ids={a.tags} tagById={tagById} max={2} />
            {cv > 0 && <span className="art-cv" title={t('Crit Value', 'Критмасса')}>{t('CV', 'КМ')} {fmtCv(cv, lang)}</span>}</h3>
          <p className="art-set">{a.name ? `${SLOT_NAME[a.slotKey][lang]} · ` : ''}{sets[a.setKey]?.name[lang] ?? a.setKey}</p>
          <p className="art-mainstat"><StatIcon stat={a.mainStatKey} size={17} /><span>{STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey}</span><b>{fmtMain(a)}</b></p>
          <ul className="art-subs">
            {a.substats.map((s, i) => (
              <li key={s.key} className={s.key.endsWith('_') ? 'pct' : 'flat'} title={`${STAT_LABEL[s.key]?.[lang] ?? s.key} +${fmtSub(s.key, s.value)}`}>
                <StatIcon stat={s.key} size={16} /><b>{fmtSub(s.key, s.value)}</b>
                {rolls && <Pips n={rolls.n[i]} alt={rolls.alt[i]} lang={lang} />}
              </li>
            ))}
          </ul>
        </div>
        {builds.length > 0 && (
          <div className="art-faces">
            <div className="art-face-col">{faces.map(face)}</div>
            {builds.length > 3 && <button type="button" className={`art-more-btn ${more ? 'on' : ''}`} aria-expanded={more} title={t('Every build with it', 'Все сборки с ним')}
              onClick={(e) => { e.stopPropagation(); setMore(!more) }}><span>+{builds.length - 3}</span><span aria-hidden="true">{more ? '▴' : '▾'}</span></button>}
          </div>
        )}
      </div>
      {more && (
        <ul className="art-builds" onClick={(e) => e.stopPropagation()}>
          {builds.map((b) => <li key={b.id}><button type="button" onClick={() => onBuild(b)}><img src={imgUrl('s', b.charKey)} alt="" width={28} height={28} /><span>{buildTitle(b, lang)}</span></button></li>)}
        </ul>
      )}
    </article>
  )
}

function ArtTable({ lang, arts, cvOf, usedBy, tagById, sort, down, onSort, chosen, onOpen }: {
  lang: Lang; arts: LibArt[]; cvOf: Map<string, number>; usedBy: Map<string, Build[]>; tagById: Map<string, ArtTag>; sort: SortKey; down: boolean; onSort: (k: SortKey) => void; chosen?: Set<string>; onOpen: (a: LibArt) => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const head = (k: SortKey, label: ReactNode, cls = '') => (
    <th className={`${cls} ${sort === k ? 'sorted' : ''}`} aria-sort={sort === k ? (down ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => onSort(k)}>{label}{sort === k && <span aria-hidden="true">{down ? '↓' : '↑'}</span>}</button>
    </th>
  )
  return (
    <div className="art-table-wrap">
      <table className="art-table">
        <thead>
          <tr>
            {chosen && <th />}
            {head('name', t('Artifact', 'Артефакт'), 'left')}
            {head('set', t('Set', 'Сет'), 'left')}
            {head('level', t('Lv.', 'Ур.'))}
            <th className="left">{t('Main stat', 'Основной')}</th>
            {SUBS.map((k) => <Fragment key={k}>{head(`sub:${k}`, <span title={STAT_LABEL[k]?.[lang]}>{SUB_SHORT[k][lang]}</span>, k.endsWith('_') ? 'pct' : 'flat')}</Fragment>)}
            {head('cv', t('CV', 'КМ'))}
            <th className="left">{t('Builds', 'Сборки')}</th>
            <th className="left">{t('Tags', 'Теги')}</th>
          </tr>
        </thead>
        <tbody>
          {arts.map((a) => {
            const rolls = rollsOf(a)
            const bs = usedBy.get(a.id) ?? []
            return (
              <tr key={a.id} className={chosen?.has(a.id) ? 'chosen' : ''} tabIndex={0} onClick={() => onOpen(a)} onKeyDown={(e) => e.key === 'Enter' && onOpen(a)}>
                {chosen && <td className="art-tick">{chosen.has(a.id) ? '✓' : ''}</td>}
                <td className="left art-name-cell"><span className={`tile r${a.rarity}`} style={{ width: 34, height: 34 }}><ArtifactIcon set={a.setKey} slot={a.slotKey} size={34} /></span><span>{a.name || SLOT_NAME[a.slotKey][lang]}</span></td>
                <td className="left art-set-cell">{sets[a.setKey]?.name[lang] ?? a.setKey}</td>
                <td>+{a.level}</td>
                <td className="left nowrap"><StatIcon stat={a.mainStatKey} size={14} /> {fmtMain(a)}</td>
                {SUBS.map((k) => {
                  const i = a.substats.findIndex((s) => s.key === k)
                  return <td key={k} className={k.endsWith('_') ? 'pct' : 'flat'}>{i < 0 ? '' : <>{fmtSub(k, a.substats[i].value)}{rolls && rolls.n[i] > 1 && <sup title={rolls.alt[i].length ? `${[rolls.n[i], ...rolls.alt[i]].join(lang === 'ru' ? ' или ' : ' or ')}` : undefined}>×{rolls.n[i]}{rolls.alt[i].length ? '?' : ''}</sup>}</>}</td>
                })}
                <td>{fmtCv(cvOf.get(a.id) ?? 0, lang)}</td>
                <td className="left art-faces-cell">{bs.slice(0, 4).map((b) => <img key={b.id} src={imgUrl('s', b.charKey)} alt="" title={buildTitle(b, lang)} width={26} height={26} loading="lazy" />)}{bs.length > 4 && <small>+{bs.length - 4}</small>}</td>
                <td className="left"><TagPills ids={a.tags} tagById={tagById} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** choosing mode: how many pieces are chosen, all shown / none, and a tag to put on them or take off */
function BulkBar({ lang, lib, save, tags, chosen, setChosen, shown }: {
  lang: Lang; lib: Lib; save: (l: Lib) => Promise<void>; tags: ArtTag[]; chosen: Set<string>; setChosen: (s: Set<string>) => void; shown: LibArt[]
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [tag, setTag] = useState('')
  const [fresh, setFresh] = useState('')
  // deleting is for good: the first click asks, the second deletes; builds lose the deleted pieces
  const [sure, setSure] = useState(false)
  const drop = async () => {
    if (!sure) { setSure(true); return }
    setSure(false)
    const now = Date.now()
    await save({ ...lib, arts: lib.arts.filter((a) => !chosen.has(a.id)), builds: lib.builds.map((b) => (Object.values(b.arts).some((id) => id && chosen.has(id))
      ? { ...b, arts: Object.fromEntries(Object.entries(b.arts).filter(([, id]) => !id || !chosen.has(id))), rev: b.rev + 1, updatedAt: now } : b)) })
    setChosen(new Set())
  }
  const apply = async (add: boolean) => {
    let id = tag
    if (tag === '~new') { if (!fresh.trim()) return; id = addTag(fresh, TAG_PALETTE[tags.length % TAG_PALETTE.length]).id; setTag(id); setFresh('') }
    if (!id) return
    const now = Date.now()
    await save({ ...lib, arts: lib.arts.map((a) => {
      if (!chosen.has(a.id)) return a
      const has = a.tags?.includes(id)
      if (add === !!has) return a
      return { ...a, tags: add ? [...(a.tags ?? []), id] : (a.tags ?? []).filter((x) => x !== id), updatedAt: now }
    }) })
  }
  return (
    <div className="art-bulk">
      <b>{t(`Chosen: ${chosen.size}`, `Выбрано: ${chosen.size}`)}</b>
      <button className="ghost on-dark" onClick={() => setChosen(new Set(shown.map((a) => a.id)))}>{t('All shown', 'Все показанные')}</button>
      <button className="ghost on-dark" disabled={!chosen.size} onClick={() => setChosen(new Set())}>{t('None', 'Снять выбор')}</button>
      <span className="bar-gap" />
      <select className="art-pick" aria-label={t('Tag', 'Тег')} value={tag} onChange={(e) => setTag(e.target.value)}>
        <option value="">{t('Tag…', 'Тег…')}</option>{tags.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="~new">{t('New tag…', 'Новый тег…')}</option>
      </select>
      {tag === '~new' && <input className="art-fresh" placeholder={t('Tag name', 'Название тега')} value={fresh} maxLength={32} onChange={(e) => setFresh(e.target.value)} />}
      <button disabled={!chosen.size || !tag || (tag === '~new' && !fresh.trim())} onClick={() => apply(true)}>{t('Put on', 'Повесить')}</button>
      <button className="ghost on-dark" disabled={!chosen.size || !tag || tag === '~new'} onClick={() => apply(false)}>{t('Take off', 'Снять')}</button>
      <button className={`ghost on-dark art-del${sure ? ' sure' : ''}`} disabled={!chosen.size} onBlur={() => setSure(false)} onClick={() => void drop()}>
        {sure ? t(`Delete ${chosen.size} for good?`, `Удалить ${chosen.size} насовсем?`) : t('Delete', 'Удалить')}</button>
    </div>
  )
}

/** the player's tags: a colour from the palette and a name each; a new one; one removed (and taken off every piece) */
function TagManager({ lang, lib, save, tags, onClose }: { lang: Lang; lib: Lib; save: (l: Lib) => Promise<void>; tags: ArtTag[]; onClose: () => void }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const backdrop = useBackdropClose(onClose)
  const [name, setName] = useState('')
  const [color, setColor] = useState(TAG_PALETTE[tags.length % TAG_PALETTE.length])
  const uses = useMemo(() => { const m = new Map<string, number>(); for (const a of lib.arts) for (const id of a.tags ?? []) m.set(id, (m.get(id) ?? 0) + 1); return m }, [lib])
  const add = () => { if (!name.trim()) return; addTag(name, color); setName(''); setColor(TAG_PALETTE[(tags.length + 1) % TAG_PALETTE.length]) }
  return (
    <div className="import-dialog" role="dialog" aria-modal="true" aria-label={t('Tags', 'Теги')} {...backdrop}>
      <div className="import-box art-tagbox">
        <h3>{t('Artifact tags', 'Теги артефактов')}</h3>
        <div className="art-tagbody">
        <ul className="art-taglist">
          {tags.map((x) => (
            <li key={x.id}>
              <Palette value={x.color} onChange={(c) => updateTag(x.id, { color: c })} lang={lang} />
              <input type="text" defaultValue={x.name} maxLength={32} aria-label={t('Name', 'Название')} onBlur={(e) => e.target.value.trim() !== x.name && updateTag(x.id, { name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
              <small title={t('Artifacts with this tag', 'Артефактов с этим тегом')}>{uses.get(x.id) ?? 0}</small>
              <button className="x dark" title={t('Remove the tag', 'Удалить тег')} onClick={() => save(removeTag(x.id, lib))}>✕</button>
            </li>
          ))}
          {!tags.length && <li className="art-tag-empty">{t('No tags yet.', 'Тегов пока нет.')}</li>}
        </ul>
        <div className="art-tagnew">
          <Palette value={color} onChange={setColor} lang={lang} />
          <input type="text" placeholder={t('New tag', 'Новый тег')} value={name} maxLength={32} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button disabled={!name.trim()} onClick={add}>{t('Add', 'Добавить')}</button>
        </div>
        </div>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Close', 'Закрыть')}</button></div>
      </div>
    </div>
  )
}

function Palette({ value, onChange, lang }: { value: string; onChange: (c: string) => void; lang: Lang }) {
  const [open, setOpen] = useState(false)
  // the swatches open in the row's own flow, on a line of their own under it: nothing to clip them inside a scrolling box
  return (
    <>
      <button type="button" className={`art-swatch ${open ? 'open' : ''}`} style={{ background: value }} aria-label={lang === 'ru' ? 'Цвет' : 'Colour'} aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && <span className="art-swatches" role="group" aria-label={lang === 'ru' ? 'Цвет' : 'Colour'}>{TAG_PALETTE.map((c) => <button key={c} type="button" className={`art-swatch ${c === value ? 'on' : ''}`} style={{ background: c }} aria-label={c} aria-pressed={c === value} onClick={() => { onChange(c); setOpen(false) }} />)}</span>}
    </>
  )
}
