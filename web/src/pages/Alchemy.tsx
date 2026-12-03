// Alchemy (#/alchemy): one character's single hits, shields and heals against one enemy in a chosen state (Max,
// 2 Dec 2026: a simpler tool than the calculator). The character and the enemy are collapsed cards with a level slider
// (on a phone two square portraits that open a sheet); on the right, "Talents" (the rows of each talent with the damage
// without a crit, the crit under it and the gain, the formula on a click) and "Modifiers" (allies, sets and weapons
// added as switchable cards). The numbers come from app/alchemy.ts over the engine.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useBackdropClose } from '../app/backdrop'
import type { Lang, MemberInput, Talent } from '../core/engine/types'
import { getCharacter, getKit, getWeapon } from '../core/engine/registry'
import { HEXEREI } from '../core/engine/aggregate'
import type { HitParts, StepKey } from '../core/engine/damage'
import { PageHead } from './parts'
import { MemberCard, CondControl } from '../app/MemberCard'
import { Picker } from '../app/Picker'
import { IconSelect } from '../app/IconSelect'
import { ArtifactIcon, ElementIcon, GameElement, TalentIcon, Tile, imgUrl } from '../app/icons'
import { STAT_LABEL, fmtInt, fmtStat, tr } from '../app/i18n'
import { useNarrow } from '../app/narrow'
import { useLibrary } from '../app/useLibrary'
import { defaultMember } from '../app/state'
import { buildToMember } from '../core/library/build'
import { siteKey } from '../core/library/good'
import { ascensionFor } from '../core/stats'
import { GALLERY, asTarget, galleryEnemy } from '../app/enemyGallery'
import { tagIcon } from '../app/charTags'
import { ALCHEMY_STORE, AURAS, ELE_WORD, TALENTS, alchemy, saveAlchemy, condRowsOf, type AlchemyEnemy, type AlchemyRow, type AlchemyState, type Aura, type DamageRow, type Modifier } from '../app/alchemy'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'

const weapons = weaponsJson as unknown as Record<string, { key: string; rarity: number; weaponType: string; name: Record<Lang, string> }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string>; setNum: number[]; rarities: number[] }>
const IMG = `${import.meta.env.BASE_URL}img/`

/** a modifier before it has an id */
type NewMod = Modifier extends infer M ? (M extends unknown ? Omit<M, 'id'> : never) : never

const DEFAULT_ENEMY = 'hilichurl'

function enemyOf(key: string, level = 100): AlchemyEnemy {
  const e = galleryEnemy(key) ?? galleryEnemy(DEFAULT_ENEMY)!
  return { ...asTarget({ level, res: 0.1 }, e), aura: 'none' }
}

function initial(): AlchemyState {
  try {
    const s = JSON.parse(localStorage.getItem(ALCHEMY_STORE) ?? 'null') as (AlchemyState & { v?: number }) | null
    if (s && s.v === 1 && s.main) { getCharacter(s.main.key); return s }
  } catch { /* an old or broken record: start over */ }
  return { main: defaultMember('Zibai'), enemy: enemyOf(DEFAULT_ENEMY), conds: {}, mods: [], counts: { moonsign: 0, hexerei: 0 } }
}

const t = (lang: Lang, en: string, ru: string) => (lang === 'ru' ? ru : en)
const pct = (v: number, lang: Lang, d = 1) => `${(v * 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: d })}%`
const num = (v: number, lang: Lang, d = 3) => v.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: d })

const TALENT_NAME: Record<Talent, Record<Lang, string>> = {
  auto: { en: 'Normal Attack', ru: 'Обычная атака' }, skill: { en: 'Elemental Skill', ru: 'Элементальный навык' }, burst: { en: 'Elemental Burst', ru: 'Взрыв стихии' },
}
const TALENT_SHORT: Record<Talent, Record<Lang, string>> = { auto: { en: 'Attack', ru: 'Атака' }, skill: { en: 'Skill', ru: 'Навык' }, burst: { en: 'Burst', ru: 'Взрыв' } }
const MOVE_DMG: Record<string, Record<Lang, string>> = {
  normal: { en: 'Normal Attack DMG', ru: 'Урон обычной атаки' }, charged: { en: 'Charged Attack DMG', ru: 'Урон заряженной атаки' },
  plunging: { en: 'Plunging Attack DMG', ru: 'Урон атаки в падении' }, skill: { en: 'Elemental Skill DMG', ru: 'Урон элементального навыка' },
  burst: { en: 'Elemental Burst DMG', ru: 'Урон взрыва стихии' },
}
const NATURAL: Record<Talent, string[]> = { auto: ['normal', 'charged', 'plunging'], skill: ['skill'], burst: ['burst'] }
const LUNAR_DMG: Record<string, Record<Lang, string>> = {
  lunarcharged: { en: 'Lunar-Charged DMG', ru: 'Урон Лунного заряда' }, lunarbloom: { en: 'Lunar-Bloom DMG', ru: 'Урон Лунной бутонизации' },
  lunarcrystallize: { en: 'Lunar-Crystallize DMG', ru: 'Урон Лунного кристалла' },
}
const STELLAR_DMG: Record<string, Record<Lang, string>> = {
  stellarconduct: { en: 'Stellar-Conduct DMG', ru: 'Урон Звёздного проводника' }, stellarswirl: { en: 'Stellar Swirl DMG', ru: 'Урон Звёздного рассеивания' },
}
const AURA_NAME: Record<Aura, Record<Lang, string>> = {
  none: { en: 'No aura', ru: 'Без ауры' }, pyro: { en: 'Pyro', ru: 'Пиро' }, hydro: { en: 'Hydro', ru: 'Гидро' }, electro: { en: 'Electro', ru: 'Электро' },
  cryo: { en: 'Cryo', ru: 'Крио' }, dendro: { en: 'Dendro', ru: 'Дендро' }, quicken: { en: 'Quicken', ru: 'Стимуляция' }, frozen: { en: 'Frozen', ru: 'Заморозка' },
  core: { en: 'Dendro Core', ru: 'Дендро-ядро' },
}
const STEP: Record<StepKey, Record<Lang, string>> = {
  flat: { en: 'flat DMG', ru: 'плоская прибавка' }, catalyze: { en: 'Aggravate / Spread', ru: 'Обострение / Разрастание' },
  dmgBonus: { en: 'DMG Bonus', ru: 'бонус урона' }, def: { en: 'enemy DEF', ru: 'защита врага' }, res: { en: 'enemy RES', ru: 'сопротивление врага' },
  amp: { en: 'Vaporize / Melt', ru: 'Пар / Таяние' }, lunarK: { en: 'Lunar multiplier', ru: 'лунный множитель' },
  reactBonus: { en: 'EM and reaction DMG Bonus', ru: 'МС и бонус урона реакции' }, baseBonus: { en: 'Base DMG Bonus', ru: 'бонус базового урона' },
  flatDirect: { en: 'flat DMG', ru: 'плоская прибавка' }, elevation: { en: 'Elevation', ru: 'Возвышение' },
  stellarMult: { en: 'Stellar multiplier', ru: 'звёздный множитель' }, reactMult: { en: 'reaction multiplier', ru: 'множитель реакции' },
}
/** steps shown as "1 + X%" */
const BONUS_STEPS = new Set<StepKey>(['dmgBonus', 'reactBonus', 'baseBonus', 'elevation', 'stellarMult'])

export function Alchemy({ lang }: { lang: Lang }) {
  const [st, setSt] = useState<AlchemyState>(initial)
  useEffect(() => { saveAlchemy(st) }, [st])
  const res = useMemo(() => alchemy(st, lang), [st, lang])
  const conds = useMemo(() => condRowsOf(res.ctx, lang), [res.ctx, lang])
  const narrow = useNarrow()
  const { lib } = useLibrary()
  const [open, setOpen] = useState<'char' | 'enemy' | null>(null)
  const sheetBackdrop = useBackdropClose(() => setOpen(null))
  const [view, setView] = useState<'talents' | 'mods'>('talents')
  const [talent, setTalent] = useState<Talent>('skill')
  const [picking, setPicking] = useState<'main' | 'ally' | null>(null)

  const c = getCharacter(st.main.key)
  const setMain = (m: MemberInput) => setSt({ ...st, main: m })
  const onCond = (key: string, v: number | boolean) => setSt({ ...st, conds: { ...st.conds, [key]: v } })
  const condValue = (r: (typeof conds)[number]) => st.conds[r.key] ?? r.dflt ?? false
  const setMod = (id: string, patch: Partial<Modifier>) => setSt({ ...st, mods: st.mods.map((m) => (m.id === id ? { ...m, ...patch } as Modifier : m)) })
  const newId = () => Math.random().toString(36).slice(2, 9)

  const placeMember = (m: MemberInput) => {
    if (picking === 'main') setSt({ ...st, main: m, conds: {} })
    else if (picking === 'ally') setSt({ ...st, mods: [...st.mods, { id: newId(), on: true, kind: 'char', member: m }] })
    setPicking(null)
  }

  const charCard = (
    <CharCard lang={lang} st={st} res={res} conds={conds} condValue={condValue} onCond={onCond} open={narrow || open === 'char'}
      toggle={() => setOpen(open === 'char' ? null : 'char')} onChange={setMain} onSwap={() => setPicking('main')}
      onCounts={(counts) => setSt({ ...st, counts })} />
  )
  const enemyCard = <EnemyCard lang={lang} enemy={st.enemy} open={narrow || open === 'enemy'} toggle={() => setOpen(open === 'enemy' ? null : 'enemy')} onChange={(enemy) => setSt({ ...st, enemy })} />

  return (
    <>
      <PageHead title={t(lang, 'Alchemy', 'Алхимия')} />
      <div className="alch">
        {narrow ? (
          <div className="alch-faces">
            <button className="alch-face" onClick={() => setOpen('char')} aria-label={c.name[lang]}>
              <Tile src={imgUrl('c', st.main.key)} rarity={c.rarity} size={84} />
              <span>{tr(lang, 'lv')} {st.main.level}</span>
            </button>
            <button className="alch-face" onClick={() => setOpen('enemy')} aria-label={galleryEnemy(st.enemy.kind)?.name[lang] ?? ''}>
              <EnemyPortrait kind={st.enemy.kind} size={84} />
              <span>{tr(lang, 'lv')} {st.enemy.level}</span>
            </button>
          </div>
        ) : (
          <div className="alch-side">{charCard}{enemyCard}</div>
        )}
        {narrow && open && (
          <div className="alch-sheet" role="dialog" aria-modal="true" {...sheetBackdrop}>
            <div className="alch-sheet-body">
              <button className="x dark alch-sheet-x" onClick={() => setOpen(null)} aria-label={t(lang, 'Close', 'Закрыть')}>✕</button>
              {open === 'char' ? charCard : enemyCard}
            </div>
          </div>
        )}

        <section className="panel alch-main">
          <div className="alch-views tabs page-tabs" role="tablist">
            <button role="tab" aria-selected={view === 'talents'} className={view === 'talents' ? 'on' : ''} onClick={() => setView('talents')}>{t(lang, 'Talents', 'Таланты')}</button>
            <button role="tab" aria-selected={view === 'mods'} className={view === 'mods' ? 'on' : ''} onClick={() => setView('mods')}>
              {t(lang, 'Modifiers', 'Модификаторы')}{st.mods.length > 0 && <small> {st.mods.filter((m) => m.on).length}/{st.mods.length}</small>}
            </button>
          </div>
          {view === 'talents' ? (
            <div className="alch-talents">
              <div className="alch-talent-tabs" role="tablist">
                {TALENTS.map((tk) => (
                  <button key={tk} role="tab" aria-selected={talent === tk} className={`alch-talent ${talent === tk ? 'on' : ''}`} onClick={() => setTalent(tk)}
                    title={(c.talents[tk]?.name as Record<Lang, string> | undefined)?.[lang]}>
                    <TalentIcon char={st.main.key} cell={tk} weaponType={c.weaponType} size={30} element={c.element} />
                    <span className="long">{TALENT_NAME[tk][lang]}</span><span className="short">{TALENT_SHORT[tk][lang]}</span>
                  </button>
                ))}
              </div>
              <div className="alch-auras" role="group" aria-label={t(lang, "Enemy's aura", 'Аура врага')}>
                {AURAS.map((a) => (
                  <button key={a} className={`alch-aura ${st.enemy.aura === a ? 'on' : ''}`} title={`${t(lang, 'Aura', 'Аура')}: ${AURA_NAME[a][lang]}`} aria-pressed={st.enemy.aura === a}
                    onClick={() => setSt({ ...st, enemy: { ...st.enemy, aura: a } })}>
                    {['pyro', 'hydro', 'electro', 'cryo', 'dendro'].includes(a) ? <GameElement element={a} size={24} /> : <span className="alch-aura-word">{a === 'none' ? '—' : AURA_NAME[a][lang]}</span>}
                  </button>
                ))}
              </div>
              <ul className="alch-rows">
                {res.tabs[talent].map((r) => <Row key={`${r.kind}:${r.id}`} lang={lang} row={r} talent={talent} res={res} />)}
                {!res.tabs[talent].length && <li className="alch-empty">—</li>}
              </ul>
            </div>
          ) : (
            <Mods lang={lang} st={st} res={res} conds={conds} condValue={condValue} onCond={onCond} setMod={setMod}
              add={(m) => setSt({ ...st, mods: [...st.mods, { ...m, id: newId() } as Modifier] })}
              remove={(id) => setSt({ ...st, mods: st.mods.filter((m) => m.id !== id) })}
              pickAlly={() => setPicking('ally')} />
          )}
        </section>
      </div>
      {picking && (
        <Picker lang={lang} taken={picking === 'main' ? [st.main.key] : [st.main.key, ...st.mods.flatMap((m) => (m.kind === 'char' ? [m.member.key] : []))]}
          onClose={() => setPicking(null)}
          onPick={(key) => placeMember(defaultMember(key))}
          onPickBuild={(b) => { const slot = lib && buildToMember(b, lib, defaultMember(b.charKey).weapon); if (slot) placeMember({ ...slot.member, buildId: b.id, buildRev: b.rev }) }}
          onPickLibChar={(ch) => {
            const d = defaultMember(siteKey(ch))
            placeMember({ ...d, level: ch.level, ...(ch.ascension < ascensionFor(ch.level) ? { ascended: false } : {}), constellation: ch.constellation, talents: { ...ch.talent } })
          }} />
      )}
    </>
  )
}

/** the level slider of a collapsed card */
function LevelSlider({ lang, value, max, onChange }: { lang: Lang; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="alch-level">
      <span>{tr(lang, 'lv')} <b>{value}</b></span>
      <input type="range" min={1} max={max} step={1} value={value} onChange={(e) => onChange(+e.target.value)} aria-label={tr(lang, 'level')} />
    </label>
  )
}

function CharCard({ lang, st, res, conds, condValue, onCond, open, toggle, onChange, onSwap, onCounts }: {
  lang: Lang; st: AlchemyState; res: ReturnType<typeof alchemy>; conds: ReturnType<typeof condRowsOf>
  condValue: (r: ReturnType<typeof condRowsOf>[number]) => number | boolean | string; onCond: (k: string, v: number | boolean) => void
  open: boolean; toggle: () => void; onChange: (m: MemberInput) => void; onSwap: () => void; onCounts: (c: AlchemyState['counts']) => void
}) {
  const m = st.main
  const c = getCharacter(m.key)
  const moonsign = !!getKit(m.key)?.isMoonsign
  const hexerei = HEXEREI.has(m.key)
  return (
    <section className={`panel alch-card alch-char ele-${c.element} ${open ? 'open' : ''}`}>
      <div className="alch-card-head">
        <button className="alch-card-face" onClick={onSwap} title={tr(lang, 'swap')} aria-label={`${tr(lang, 'swap')}: ${c.name[lang]}`}>
          <Tile src={imgUrl('c', m.key)} rarity={c.rarity} size={64} />
          <span className="face-ele"><GameElement element={c.element} size={20} /></span>
        </button>
        <div className="alch-card-id">
          <h3>{c.name[lang]}</h3>
          <LevelSlider lang={lang} value={m.level} max={100} onChange={(level) => onChange({ ...m, level, ascended: undefined })} />
        </div>
        <button className="alch-chev" onClick={toggle} aria-expanded={open} aria-label={open ? t(lang, 'Collapse', 'Свернуть') : t(lang, 'Expand', 'Развернуть')}>{open ? '▴' : '▾'}</button>
      </div>
      {open && (
        <div className="alch-card-body">
          <MemberCard lang={lang} index={0} m={m} party={[m]} stats={res.stats[0] ?? {}} conds={conds} condValue={condValue}
            onChange={onChange} onCond={onCond} onRemove={toggle} onSwap={onSwap} share={null} dmg={null} hits={[]} detail={false} />
          {(moonsign || hexerei) && (
            <div className="alch-counts">
              {moonsign && (
                <label><img src={tagIcon('Moon_Full')} alt="" width={18} height={18} />{t(lang, 'Moonsign', 'Лунное знамение')}
                  <select value={Math.max(1, Math.min(2, st.counts.moonsign || 1))} onChange={(e) => onCounts({ ...st.counts, moonsign: +e.target.value })}>
                    <option value={1}>{t(lang, 'Nascent Gleam', 'Зарождающееся сияние')}</option>
                    <option value={2}>{t(lang, 'Ascendant Gleam', 'Высшее сияние')}</option>
                  </select>
                </label>
              )}
              {hexerei && (
                <label><img src={tagIcon('Icon_Hexerei')} alt="" width={18} height={18} />{t(lang, 'Hexerei in the party', 'Ведьм в отряде')}
                  <select value={Math.max(1, st.counts.hexerei || 1)} onChange={(e) => onCounts({ ...st.counts, hexerei: +e.target.value })}>
                    {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function EnemyPortrait({ kind, size }: { kind?: string; size: number }) {
  const e = galleryEnemy(kind)
  return <span className="tile r1 alch-enemy-face" style={{ width: size, height: size }}>{e && <img src={IMG + e.img} alt="" draggable={false} />}</span>
}

function EnemyCard({ lang, enemy, open, toggle, onChange }: { lang: Lang; enemy: AlchemyEnemy; open: boolean; toggle: () => void; onChange: (e: AlchemyEnemy) => void }) {
  const e = galleryEnemy(enemy.kind)
  const options = useMemo(() => GALLERY.map((g) => ({ key: g.key, label: g.name[lang], icon: <span className="tile r1" style={{ width: 40, height: 40 }}><img src={IMG + g.img} alt="" loading="lazy" /></span> })), [lang])
  const resLine = Object.entries(enemy.resBy ?? {}).map(([el, v]) => `${ELE_WORD[el]?.[lang] ?? el} ${pct(v as number, lang)}`)
  return (
    <section className={`panel alch-card alch-enemy ${open ? 'open' : ''}`}>
      <div className="alch-card-head">
        <button className="alch-card-face" onClick={toggle} aria-label={e?.name[lang] ?? ''}><EnemyPortrait kind={enemy.kind} size={64} /></button>
        <div className="alch-card-id">
          <h3>{e?.name[lang] ?? t(lang, 'Enemy', 'Противник')}</h3>
          <LevelSlider lang={lang} value={enemy.level} max={120} onChange={(level) => onChange({ ...enemy, level })} />
        </div>
        <button className="alch-chev" onClick={toggle} aria-expanded={open} aria-label={open ? t(lang, 'Collapse', 'Свернуть') : t(lang, 'Expand', 'Развернуть')}>{open ? '▴' : '▾'}</button>
      </div>
      {open && (
        <div className="alch-card-body alch-enemy-body">
          <IconSelect label={t(lang, 'Enemy', 'Противник')} searchPlaceholder={tr(lang, 'search')} value={enemy.kind ?? ''} empty={t(lang, 'Enemy', 'Противник')}
            options={options} onChange={(k) => onChange({ ...enemyOf(k, enemy.level), aura: enemy.aura, resShred: enemy.resShred, defShred: enemy.defShred })} />
          <div className="alch-fields">
            <label>{t(lang, 'RES', 'Сопротивление')}
              <span><input type="number" min={-100} max={300} step={5} value={Math.round(enemy.res * 100)} onChange={(ev) => { const v = +ev.target.value; if (Number.isFinite(v)) onChange({ ...enemy, res: v / 100 }) }} />%</span></label>
            <label>{t(lang, 'RES shred', 'Снижение сопротивления')}
              <span><input type="number" min={0} max={200} step={5} value={Math.round((enemy.resShred ?? 0) * 100)} onChange={(ev) => onChange({ ...enemy, resShred: Math.max(0, +ev.target.value || 0) / 100 })} />%</span></label>
            <label>{t(lang, 'DEF reduction', 'Снижение защиты')}
              <span><input type="number" min={0} max={90} step={5} value={Math.round((enemy.defShred ?? 0) * 100)} onChange={(ev) => onChange({ ...enemy, defShred: Math.min(90, Math.max(0, +ev.target.value || 0)) / 100 })} />%</span></label>
          </div>
          {(resLine.length > 0 || (enemy.immune?.length ?? 0) > 0) && (
            <p className="alch-res-note">{[...resLine, ...(enemy.immune ?? []).map((el) => `${ELE_WORD[el]?.[lang] ?? el}: ${t(lang, 'immune', 'невосприимчив')}`)].join(' · ')}</p>
          )}
        </div>
      )}
    </section>
  )
}

const MOVE_WORD: Record<string, Record<Lang, string>> = {
  normal: { en: 'Normal Attack', ru: 'обычной атаки' }, charged: { en: 'Charged Attack', ru: 'заряженной атаки' }, plunging: { en: 'Plunging Attack', ru: 'атаки в падении' },
  skill: { en: 'Skill', ru: 'навыка' }, burst: { en: 'Burst', ru: 'взрыва стихии' },
}
const LUNAR_WORD: Record<string, Record<Lang, string>> = {
  lunarcharged: { en: 'Lunar-Charged', ru: 'Лунного заряда' }, lunarbloom: { en: 'Lunar-Bloom', ru: 'Лунной бутонизации' }, lunarcrystallize: { en: 'Lunar-Crystallize', ru: 'Лунного кристалла' },
}
/** a stat a buff gives, in words; undefined for keys with no plain name */
function givenName(k: string, lang: Lang): string | undefined {
  if (STAT_LABEL[k]) return STAT_LABEL[k][lang]
  if (k === 'dmg_') return t(lang, 'DMG Bonus', 'Бонус урона')
  let m = /^(\w+?)_(dmg_|baseDmg_|critRate_|critDMG_|dmgInc)$/.exec(k)
  if (m && LUNAR_WORD[m[1]]) {
    const w = LUNAR_WORD[m[1]][lang]
    return { dmg_: t(lang, `${w} DMG`, `урон ${w}`), baseDmg_: t(lang, `${w} Base DMG`, `базовый урон ${w}`), critRate_: t(lang, `${w} CRIT Rate`, `шанс крита ${w}`), critDMG_: t(lang, `${w} CRIT DMG`, `крит. урон ${w}`), dmgInc: t(lang, `${w} flat DMG`, `плоский урон ${w}`) }[m[2]]
  }
  if (m && MOVE_WORD[m[1]]) return { dmg_: t(lang, `${MOVE_WORD[m[1]].en} DMG`, `урон ${MOVE_WORD[m[1]].ru}`), critRate_: t(lang, `${MOVE_WORD[m[1]].en} CRIT Rate`, `шанс крита ${MOVE_WORD[m[1]].ru}`), critDMG_: t(lang, `${MOVE_WORD[m[1]].en} CRIT DMG`, `крит. урон ${MOVE_WORD[m[1]].ru}`), dmgInc: t(lang, `${MOVE_WORD[m[1]].en} flat DMG`, `плоский урон ${MOVE_WORD[m[1]].ru}`) }[m[2] as 'dmg_']
  m = /^(\w+)_enemyRes_$/.exec(k)
  if (m && ELE_WORD[m[1]]) return t(lang, `enemy ${ELE_WORD[m[1]].en} RES`, `сопр. врага ${ELE_WORD[m[1]].ru}`)
  if (k === 'enemyDefRed_') return t(lang, 'enemy DEF reduction', 'снижение защиты врага')
  return undefined
}
function givenLine(given: Record<string, number>, lang: Lang): string {
  return Object.entries(given).flatMap(([k, v]) => { const n = givenName(k, lang); return n ? [`${n} ${v > 0 ? '+' : ''}${fmtStat(k, v, lang)}`] : [] }).slice(0, 4).join(', ')
}

/** the game's own labels of a hit: its element, the DMG type it counts as where that differs from its talent, Lunar
 *  and Stellar DMG */
function Badges({ lang, row, talent }: { lang: Lang; row: DamageRow; talent: Talent }) {
  const out: ReactNode[] = []
  const kind = (row.parts as HitParts | undefined)?.family
  const move = row.kind === 'hit' ? row.move : undefined
  if (kind === 'talent' && move && !NATURAL[talent].includes(move) && MOVE_DMG[move]) out.push(<span key="move" className="alch-badge">{MOVE_DMG[move][lang]}</span>)
  if (kind === 'lunar' && row.lunar) out.push(<span key="lunar" className="alch-badge glyph-badge"><img src={tagIcon('Moon_Full')} alt="" width={14} height={14} />{LUNAR_DMG[row.lunar][lang]}</span>)
  if (row.nightsoul) out.push(<span key="ns" className="alch-badge glyph-badge"><img src={tagIcon('Natlan')} alt="" width={14} height={14} />{t(lang, 'Nightsoul', 'Ночной дух')}</span>)
  for (const a of row.arkhe ?? []) out.push(<span key={a} className="alch-badge glyph-badge"><img src={tagIcon(a === 'pneuma' ? 'Pneuma' : 'Ousia')} alt="" width={14} height={14} />{a === 'pneuma' ? t(lang, 'Pneuma', 'Пневма') : t(lang, 'Ousia', 'Усия')}</span>)
  if (kind === 'stellar' && row.stellar) out.push(<span key="stellar" className="alch-badge glyph-badge"><img src={tagIcon('Stellar')} alt="" width={14} height={14} />{STELLAR_DMG[row.stellar][lang]}</span>)
  return out.length ? <span className="alch-badges">{out}</span> : null
}

function Row({ lang, row, talent, res }: { lang: Lang; row: AlchemyRow; talent: Talent; res: ReturnType<typeof alchemy> }) {
  const [open, setOpen] = useState(false)
  if (row.kind === 'shield') {
    const s = row.shield
    const geo = row.element === 'geo'
    return (
      <li className={`alch-row shield ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
        <div className="alch-row-label"><GameElement element={row.element} size={18} /> {row.label}</div>
        <div className="alch-row-num">
          <b>{fmtInt(s.hp, lang)}</b>
          <small>{s.strength !== 1 && <>{t(lang, 'with Shield Strength', 'с прочностью щита')} {fmtInt(s.hp * s.strength, lang)} · </>}
            {geo ? t(lang, 'vs any DMG ×1.5', 'против любого урона ×1,5') : `${t(lang, 'vs', 'против')} ${ELE_WORD[row.element][lang]} ×2,5`}: {fmtInt(s.same, lang)}</small>
        </div>
        {open && (
          <ol className="alch-formula">
            {row.emBonus !== undefined ? <li>{t(lang, 'Level base', 'База по уровню')} {num(row.flat, lang, 2)}</li> : <Terms lang={lang} terms={row.terms} flat={row.flat} />}
            {row.emBonus !== undefined && <li>× (1 + {pct(row.emBonus, lang)} {t(lang, 'EM', 'МС')}{s.strength - 1 - row.emBonus > 1e-9 ? ` + ${pct(s.strength - 1 - row.emBonus, lang)} ${t(lang, 'Shield Strength', 'прочность щита')}` : ''})</li>}
            {row.mult !== undefined && row.mult !== 1 && <li>× {num(row.mult, lang, 2)} {t(lang, 'Hold', 'удержание')}</li>}
            {row.emBonus === undefined && s.strength !== 1 && <li>× (1 + {pct(s.strength - 1, lang)}) {t(lang, 'Shield Strength', 'прочность щита')}</li>}
            <li>× {geo ? '1,5' : '2,5'} {geo ? t(lang, 'Geo shield, any DMG', 'гео щит, любой урон') : t(lang, 'its own element', 'свой элемент')} = <b>{fmtInt(s.same, lang)}</b></li>
            {!geo && <li>{t(lang, 'other DMG', 'другой урон')} = <b>{fmtInt(s.other, lang)}</b></li>}
          </ol>
        )}
      </li>
    )
  }
  if (row.kind === 'heal') {
    const h = row.heal
    return (
      <li className={`alch-row heal ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
        <div className="alch-row-label"><img className="status-icon" src={imgUrl('ui', 'Item_Recovery_HpAdd')} alt="" width={18} height={18} /> {row.label}</div>
        <div className="alch-row-num">
          <b>{fmtInt(h.amount, lang)}</b>
          {h.bonus !== 1 && <small>{t(lang, 'Healing Bonus', 'бонус лечения')} +{pct(h.bonus - 1, lang)}</small>}
        </div>
        {open && (
          <ol className="alch-formula">
            <Terms lang={lang} terms={row.terms} flat={row.flat} />
            {h.bonus !== 1 && <li>× (1 + {pct(h.bonus - 1, lang)}) {t(lang, 'Healing Bonus and Incoming Healing Bonus', 'бонус лечения и входящего лечения')}</li>}
            <li>= <b>{fmtInt(h.amount, lang)}</b></li>
          </ol>
        )}
      </li>
    )
  }
  const canCrit = row.crit > row.plain + 1e-9
  return (
    <li className={`alch-row ${row.kind} ${open ? 'open' : ''}`} onClick={() => setOpen(!open)}>
      <div className="alch-row-label">
        <ElementIcon element={row.element} size={16} /> {row.label}
        <Badges lang={lang} row={row} talent={talent} />
      </div>
      <div className="alch-row-num">
        <b>{fmtInt(row.plain, lang)}</b>
        {canCrit && <small>{t(lang, 'crit', 'крит')} {fmtInt(row.crit, lang)} · +{fmtInt(row.crit - row.plain, lang)}</small>}
      </div>
      {open && <Formula lang={lang} row={row} res={res} />}
    </li>
  )
}

function Terms({ lang, terms, flat }: { lang: Lang; terms: { stat: string; mv: number; value: number }[]; flat: number }) {
  return (
    <li>{terms.map((x, i) => <span key={i}>{i > 0 && ' + '}{STAT_LABEL[x.stat]?.[lang] ?? x.stat} {fmtInt(x.value, lang)} × {pct(x.mv, lang, 2)}</span>)}
      {flat ? `${terms.length ? ' + ' : ''}${num(flat, lang, 1)}` : ''}</li>
  )
}

function Formula({ lang, row, res }: { lang: Lang; row: DamageRow; res: ReturnType<typeof alchemy> }) {
  if (row.contributions) {
    const sorted = [...row.contributions].sort((a, b) => b.part.plain - a.part.plain)
    const w = [0.6, 0.3, 0.05, 0.05]
    return (
      <ol className="alch-formula">
        {sorted.map((q, i) => (
          <li key={q.member}>{getCharacter(q.key).name[lang]}: {fmtInt(q.part.plain, lang)} ({t(lang, 'crit', 'крит')} {pct(q.part.cr, lang)} / {pct(q.part.cd, lang)}) × {num(w[i] ?? 0, lang, 2)}</li>
        ))}
        <li>= <b>{fmtInt(row.plain, lang)}</b> {t(lang, 'without crits', 'без критов')} · {t(lang, 'all crit', 'все с критом')} {fmtInt(row.crit, lang)} · {t(lang, 'average', 'средний')} {fmtInt(row.avg, lang)}</li>
      </ol>
    )
  }
  const p = row.parts!
  const steps = p.steps.filter((s) => (s.op === '+' ? Math.abs(s.v) > 1e-9 : Math.abs(s.v - 1) > 1e-9))
  void res
  return (
    <ol className="alch-formula">
      {row.terms ? <Terms lang={lang} terms={row.terms} flat={0} />
        : <li>{p.family === 'transformative' ? t(lang, 'Level multiplier', 'Множитель уровня') : t(lang, 'Scaled part', 'Масштабируемая часть')} {num(p.scaled, lang, 2)}</li>}
      {row.mult !== undefined && Math.abs(row.mult - 1) > 1e-9 && <li>× {num(row.mult, lang)} {t(lang, 'special multiplier', 'особый множитель')}</li>}
      {steps.map((s, i) => (
        <li key={i}>{s.op === '+' ? `+ ${num(s.v, lang, 1)}` : BONUS_STEPS.has(s.k) ? `× (1 + ${pct(s.v - 1, lang)})` : `× ${num(s.v, lang)}`} {s.k === 'amp' && row.amp ? tr2(row.amp, lang) : STEP[s.k][lang]}</li>
      ))}
      <li>= <b>{fmtInt(p.plain, lang)}</b> {t(lang, 'without crit', 'без крита')}</li>
      {p.crit > p.plain && <li>× (1 + {pct(p.cd, lang)}) = <b>{fmtInt(p.crit, lang)}</b> {t(lang, 'crit', 'с критом')} · {t(lang, 'CRIT Rate', 'шанс')} {pct(p.cr, lang)} · {t(lang, 'average', 'средний')} {fmtInt(p.avg, lang)}</li>}
    </ol>
  )
}
const tr2 = (a: string, lang: Lang) => ({ vaporize: { en: 'Vaporize', ru: 'Пар' }, melt: { en: 'Melt', ru: 'Таяние' }, aggravate: { en: 'Aggravate', ru: 'Обострение' }, spread: { en: 'Spread', ru: 'Разрастание' } } as Record<string, Record<Lang, string>>)[a]?.[lang] ?? a

function Mods({ lang, st, res, conds, condValue, onCond, setMod, add, remove, pickAlly }: {
  lang: Lang; st: AlchemyState; res: ReturnType<typeof alchemy>; conds: ReturnType<typeof condRowsOf>
  condValue: (r: ReturnType<typeof condRowsOf>[number]) => number | boolean | string; onCond: (k: string, v: number | boolean) => void
  setMod: (id: string, patch: Partial<Modifier>) => void; add: (m: NewMod) => void; remove: (id: string) => void; pickAlly: () => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  const setOptions = useMemo(() => Object.entries(sets).filter(([, s]) => s.rarities.includes(5) || s.rarities.includes(4))
    .sort(([, a], [, b]) => a.name[lang].localeCompare(b.name[lang], lang))
    .map(([k, s]) => ({ key: k, label: s.name[lang], icon: <span className="tile r5" style={{ width: 40, height: 40 }}><ArtifactIcon set={k} size={40} /></span> })), [lang])
  const weaponOptions = useMemo(() => Object.values(weapons).sort((a, b) => b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang))
    .map((w) => ({ key: w.key, label: w.name[lang], rarity: w.rarity, icon: <Tile src={imgUrl('w', w.key)} rarity={w.rarity} size={40} /> })), [lang])
  const teamConds = conds.filter((r) => r.owner === -1)
  return (
    <div className="alch-mods">
      <div className="alch-add">
        <span className="alch-add-title">{t(lang, 'Add a modifier', 'Добавить модификатор')}</span>
        <button className="small ghost" onClick={pickAlly}>+ {t(lang, 'Character', 'Персонаж')}</button>
        <IconSelect label={t(lang, 'Artifacts', 'Артефакты')} searchPlaceholder={tr(lang, 'search')} value="" empty={`+ ${t(lang, 'Artifacts', 'Артефакты')}`}
          options={setOptions} onChange={(k) => k && add({ on: true, kind: 'set', set: k, pieces: (sets[k]?.setNum ?? [4]).includes(4) ? 4 : 2 })} minWidth={300} />
        <IconSelect label={t(lang, 'Weapon', 'Оружие')} searchPlaceholder={tr(lang, 'search')} value="" empty={`+ ${t(lang, 'Weapon', 'Оружие')}`}
          options={weaponOptions} onChange={(k) => k && add({ on: true, kind: 'weapon', weapon: { key: k, level: 90, refinement: (weapons[k]?.rarity ?? 5) <= 4 ? 5 : 1 } })} minWidth={300} />
      </div>
      <div className="alch-mod-list">
        {st.mods.map((m) => {
          const i = res.modOf.indexOf(m.id)
          const given = i >= 0 ? res.given[i] ?? {} : {}
          const myConds = i >= 0 ? conds.filter((r) => r.owner === i) : []
          const isOpen = open === m.id
          const name = m.kind === 'char' ? getCharacter(m.member.key).name[lang] : m.kind === 'set' ? sets[m.set]?.name[lang] : getWeapon(m.weapon.key).name[lang]
          const icon = m.kind === 'char' ? <Tile src={imgUrl('c', m.member.key)} rarity={getCharacter(m.member.key).rarity} size={44} />
            : m.kind === 'set' ? <span className="tile r5" style={{ width: 44, height: 44 }}><ArtifactIcon set={m.set} size={44} /></span>
              : <Tile src={imgUrl('w', m.weapon.key)} rarity={weapons[m.weapon.key]?.rarity ?? 4} size={44} />
          return (
            <section key={m.id} className={`alch-mod ${m.on ? 'on' : 'off'} ${isOpen ? 'open' : ''}`}>
              <div className="alch-mod-head">
                <label className="alch-switch" title={m.on ? t(lang, 'On', 'Включён') : t(lang, 'Off', 'Выключен')}>
                  <input type="checkbox" checked={m.on} onChange={(e) => setMod(m.id, { on: e.target.checked })} />
                </label>
                {icon}
                <div className="alch-mod-id">
                  <b>{name}</b>
                  <small>{m.kind === 'set' ? `${m.pieces} ${t(lang, 'pc', 'шт.')}` : m.kind === 'weapon' ? `R${m.weapon.refinement}` : `C${m.member.constellation}`}
                    {givenLine(given, lang) && ` · ${givenLine(given, lang)}`}</small>
                </div>
                <button className="alch-chev" onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen} aria-label={isOpen ? t(lang, 'Collapse', 'Свернуть') : t(lang, 'Expand', 'Развернуть')}>{isOpen ? '▴' : '▾'}</button>
                <button className="x dark" onClick={() => remove(m.id)} aria-label={tr(lang, 'remove')} title={tr(lang, 'remove')}>✕</button>
              </div>
              {isOpen && (
                <div className="alch-mod-body">
                  {m.kind === 'char' ? (
                    <MemberCard lang={lang} index={i < 0 ? 99 : i} m={m.member} party={res.ctx.members.filter((x) => !x.ghost)} stats={i >= 0 ? res.stats[i] ?? {} : {}} conds={conds} condValue={condValue}
                      onChange={(member) => setMod(m.id, { member } as Partial<Modifier>)} onCond={onCond} onRemove={() => remove(m.id)} onSwap={() => {}} share={null} dmg={null} hits={[]} detail={false} />
                  ) : (
                    <>
                      {m.kind === 'set' ? (
                        <label className="alch-inline">{t(lang, 'Pieces', 'Комплект')}
                          <select value={m.pieces} onChange={(e) => setMod(m.id, { pieces: +e.target.value as 2 | 4 })}>
                            {(sets[m.set]?.setNum ?? [2, 4]).filter((n) => n === 2 || n === 4).map((n) => <option key={n} value={n}>{n}</option>)}
                          </select></label>
                      ) : (
                        <label className="alch-inline">{tr(lang, 'refinement')}
                          <select value={m.weapon.refinement} onChange={(e) => setMod(m.id, { weapon: { ...m.weapon, refinement: +e.target.value } } as Partial<Modifier>)}>
                            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>R{n}</option>)}
                          </select></label>
                      )}
                      {myConds.length > 0 ? <div className="conds">{myConds.map((r) => <CondControl key={r.key} lang={lang} row={r} value={condValue(r)} onCond={onCond} />)}</div>
                        : !Object.keys(given).length && <p className="alch-res-note">{t(lang, 'Gives the character nothing here', 'Персонажу здесь ничего не даёт')}</p>}
                    </>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
      {teamConds.length > 0 && (
        <div className="conds alch-team-conds">{teamConds.map((r) => <CondControl key={r.key} lang={lang} row={r} value={condValue(r)} onCond={onCond} />)}</div>
      )}
    </div>
  )
}
