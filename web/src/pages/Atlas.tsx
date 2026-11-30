// Atlas: every character, weapon and artifact set in the game data, as a card grid with a detail panel.
// Preview: the grids, the filters and the passive / set texts are real; the stat tables are still to come.
import { useMemo, useState } from 'react'
import type { Lang } from '../core/engine/types'
import index from '../data/characterIndex.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { ArtifactIcon, GameElement, imgUrl, SLOT_CELLS, TalentIcon, Tile } from '../app/icons'
import { ELEMENT_LABEL } from '../app/breakdown'
import { PageHead, Panel, Tabs } from './parts'

type Kind = 'chars' | 'weapons' | 'sets'
interface Weapon { key: string; name: Record<Lang, string>; weaponType: string; rarity: number; passiveName: Record<Lang, string>; passive: Record<Lang, string[]> }
interface ASet { key: string; name: Record<Lang, string>; rarities: number[]; setNum: number[]; effects: Record<Lang, Record<string, string>> }
const WEAPONS = Object.values(weaponsJson as unknown as Record<string, Weapon>)
const SETS = Object.values(setsJson as unknown as Record<string, ASet>)
const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] as const
const TYPES = ['sword', 'claymore', 'polearm', 'bow', 'catalyst'] as const
const TYPE_NAME: Record<string, Record<Lang, string>> = {
  sword: { en: 'Sword', ru: 'Одноручный меч' }, claymore: { en: 'Claymore', ru: 'Двуручный меч' }, polearm: { en: 'Polearm', ru: 'Древковое' },
  bow: { en: 'Bow', ru: 'Лук' }, catalyst: { en: 'Catalyst', ru: 'Катализатор' },
}
/** game texts mark numbers with colour tags (<cryo>20%</cryo>): plain text here */
const plain = (s: string) => s.replace(/<[^>]+>/g, '')

export function Atlas({ lang }: { lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [kind, setKind] = useState<Kind>('chars')
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(null)
  const [type, setType] = useState<string | null>(null)
  const [sel, setSel] = useState<Record<Kind, string>>({ chars: 'Furina', weapons: 'AquilaFavonia', sets: 'EmblemOfSeveredFate' })
  const ql = q.trim().toLowerCase()
  const match = (n: Record<Lang, string>) => !ql || n.en.toLowerCase().includes(ql) || n.ru.toLowerCase().includes(ql)

  const chars = useMemo(() => index.filter((c) => (!ele || c.element === ele) && (!type || c.weaponType === type) && match(c.name))
    .sort((a, b) => b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang)), [ele, type, ql, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  const weapons = useMemo(() => WEAPONS.filter((w) => (!type || w.weaponType === type) && match(w.name))
    .sort((a, b) => b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang)), [type, ql, lang]) // eslint-disable-line react-hooks/exhaustive-deps
  const sets = useMemo(() => SETS.filter((s) => match(s.name)).sort((a, b) => Math.max(...b.rarities) - Math.max(...a.rarities) || a.name[lang].localeCompare(b.name[lang], lang)), [ql, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const c = index.find((x) => x.key === sel.chars)
  const w = WEAPONS.find((x) => x.key === sel.weapons)
  const s = SETS.find((x) => x.key === sel.sets)
  const pick = (k: string) => setSel({ ...sel, [kind]: k })

  return (
    <>
      <PageHead title={t('Atlas', 'Атлас')}
        lede={t('Every character, weapon and artifact set of the live game in one place.', 'Все персонажи, оружие и сеты артефактов живой версии игры в одном месте.')}
        note={t('Preview of the section. The lists, filters and effect texts are real game data; talent and stat tables come next.', 'Макет раздела. Списки, фильтры и тексты эффектов настоящие, из данных игры; таблицы талантов и статов появятся следом.')} />
      <div className="page-bar">
        <Tabs label={t('Kind', 'Вид')} value={kind} onChange={setKind} tabs={[
          { key: 'chars', name: t('Characters', 'Персонажи'), count: index.length },
          { key: 'weapons', name: t('Weapons', 'Оружие'), count: WEAPONS.length },
          { key: 'sets', name: t('Artifact sets', 'Сеты артефактов'), count: SETS.length },
        ]} />
        <input className="picker-search" placeholder={t('Search', 'Поиск')} value={q} onChange={(e) => setQ(e.target.value)} />
        {kind === 'chars' && (
          <div className="filter" role="group" aria-label={t('Element', 'Стихия')}>
            {ELEMENTS.map((e) => (
              <button key={e} className={`filter-btn ${ele === e ? 'on' : ''}`} aria-label={ELEMENT_LABEL[e][lang]} title={ELEMENT_LABEL[e][lang]} aria-pressed={ele === e} onClick={() => setEle(ele === e ? null : e)}>
                <GameElement element={e} size={26} />
              </button>
            ))}
          </div>
        )}
        {kind !== 'sets' && (
          <div className="filter" role="group" aria-label={t('Weapon type', 'Тип оружия')}>
            {TYPES.map((x) => (
              <button key={x} className={`filter-btn ${type === x ? 'on' : ''}`} aria-label={TYPE_NAME[x][lang]} title={TYPE_NAME[x][lang]} aria-pressed={type === x} onClick={() => setType(type === x ? null : x)}>
                <img src={imgUrl('ui', x)} alt="" width={24} height={24} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="split-view">
        <Panel className="grid-panel">
          <div className="card-grid">
            {kind === 'chars' && chars.map((x) => (
              <button key={x.key} className={`pick r${x.rarity} ${sel.chars === x.key ? 'sel' : ''}`} onClick={() => pick(x.key)}>
                <span className="pick-art">
                  <img src={imgUrl('c', x.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                  <span className="pick-ele"><GameElement element={x.element} size={20} /></span>
                </span>
                <span className="pick-name">{x.name[lang]}</span>
              </button>
            ))}
            {kind === 'weapons' && weapons.map((x) => (
              <button key={x.key} className={`pick r${x.rarity} ${sel.weapons === x.key ? 'sel' : ''}`} onClick={() => pick(x.key)} title={x.name[lang]}>
                <span className={`pick-art tile r${x.rarity}`}><img src={imgUrl('w', x.key)} alt="" loading="lazy" decoding="async" draggable={false} /></span>
                <span className="pick-name">{x.name[lang]}</span>
              </button>
            ))}
            {kind === 'sets' && sets.map((x) => (
              <button key={x.key} className={`pick r${Math.max(...x.rarities)} ${sel.sets === x.key ? 'sel' : ''}`} onClick={() => pick(x.key)} title={x.name[lang]}>
                <span className={`pick-art tile r${Math.max(...x.rarities)} set-art`}><ArtifactIcon set={x.key} size={72} /></span>
                <span className="pick-name">{x.name[lang]}</span>
              </button>
            ))}
            {((kind === 'chars' && !chars.length) || (kind === 'weapons' && !weapons.length) || (kind === 'sets' && !sets.length)) && (
              <p className="empty-note">{t('Nothing matches. Clear the search or the filters.', 'Ничего не нашлось. Сбрось поиск или фильтры.')}</p>
            )}
          </div>
        </Panel>

        <aside className="detail">
          {kind === 'chars' && c && (
            <Panel title={<><Tile src={imgUrl('c', c.key)} rarity={c.rarity} size={64} /><div><h3>{c.name[lang]}</h3><span className={`stars r${c.rarity}`}>{'★'.repeat(c.rarity)}</span></div></>}>
              <dl className="facts">
                <div><dt>{t('Element', 'Стихия')}</dt><dd><GameElement element={c.element} size={18} /> {ELEMENT_LABEL[c.element]?.[lang]}</dd></div>
                <div><dt>{t('Weapon', 'Оружие')}</dt><dd>{TYPE_NAME[c.weaponType]?.[lang]}</dd></div>
              </dl>
              <h4>{t('Talents', 'Таланты')}</h4>
              <div className="talent-row">
                {(['auto', 'skill', 'burst', 'passive1', 'passive2', 'passive3'] as const).map((cell) => <TalentIcon key={cell} char={c.key} cell={cell} weaponType={c.weaponType} size={42} element={c.element} />)}
              </div>
              <h4>{t('Constellations', 'Созвездия')}</h4>
              <div className="talent-row">
                {([1, 2, 3, 4, 5, 6] as const).map((n) => <TalentIcon key={n} char={c.key} cell={`constellation${n}`} size={42} element={c.element} />)}
              </div>
              <p className="soon">{t('Talent multipliers by level, base stats and ascension, and the kit as this calculator models it will be listed here.', 'Здесь будут множители талантов по уровням, базовые статы и возвышение, а также кит в том виде, как его считает калькулятор.')}</p>
            </Panel>
          )}
          {kind === 'weapons' && w && (
            <Panel title={<><Tile src={imgUrl('w', w.key)} rarity={w.rarity} size={64} /><div><h3>{w.name[lang]}</h3><span className={`stars r${w.rarity}`}>{'★'.repeat(w.rarity)}</span></div></>}>
              <dl className="facts"><div><dt>{t('Type', 'Тип')}</dt><dd>{TYPE_NAME[w.weaponType]?.[lang]}</dd></div></dl>
              {w.passiveName?.[lang] && <h4>{w.passiveName[lang]}</h4>}
              {w.passive?.[lang]?.[0] && <p className="game-text"><b>R1.</b> {plain(w.passive[lang][0])}</p>}
              {w.passive?.[lang]?.[4] && w.passive[lang][4] !== w.passive[lang][0] && <p className="game-text"><b>R5.</b> {plain(w.passive[lang][4])}</p>}
              <p className="soon">{t('Base ATK and the secondary stat by level will be listed here.', 'Здесь будут базовая атака и дополнительный стат по уровням.')}</p>
            </Panel>
          )}
          {kind === 'sets' && s && (
            <Panel title={<><span className={`tile r${Math.max(...s.rarities)}`} style={{ width: 64, height: 64 }}><ArtifactIcon set={s.key} size={64} /></span><div><h3>{s.name[lang]}</h3><span className={`stars r${Math.max(...s.rarities)}`}>{'★'.repeat(Math.max(...s.rarities))}</span></div></>}>
              <div className="talent-row">{SLOT_CELLS.map((slot) => <ArtifactIcon key={slot} set={s.key} slot={slot} size={46} />)}</div>
              {Object.entries(s.effects[lang] ?? {}).map(([n, text]) => (
                <p key={n} className="game-text"><b>{n} {t('pc.', 'шт.')}</b> {plain(text)}</p>
              ))}
            </Panel>
          )}
        </aside>
      </div>
    </>
  )
}
