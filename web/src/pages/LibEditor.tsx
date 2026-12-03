// Adding and editing library items by hand (spec §3.4): a character, a weapon, an artifact (set, slot, main stat, up
// to four substats, with a plausibility check of each substat against the game's roll values), and a build (a
// character, a weapon of its type, a piece for each slot, sorted by the character's substat priorities).
import { useEffect, useState } from 'react'
import { useBackdropClose } from '../app/backdrop'
import { dropDraft, useDraft } from '../app/drafts'
import type { Lang } from '../core/engine/types'
import { getKit } from '../core/engine/registry'
import { recFor } from '../core/recs'
import { siteKey } from '../core/library/good'
import { newId, SLOTS, type Build, type LibArt, type LibChar, type Library, type LibWeapon, type Slot } from '../core/library/types'
import artifactStats from '../data/artifactStats.json'
import charIndex from '../data/characterIndex.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import rolesJson from '../data/roles.json'
import { STAT_LABEL } from '../app/i18n'
import { ArtifactIcon, GameElement, imgUrl, StatIcon, TalentIcon, Tile } from '../app/icons'
import { CardBg, cardTone, toneStyle, weaponCard } from '../app/namecards'
import { addTag, TAG_PALETTE, useArtTags } from '../app/artTags'

const CHARS = charIndex as { key: string; name: Record<Lang, string>; element: string; weaponType: string; rarity: number }[]
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number; weaponType: string }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string>; rarities: number[] }>
const SUB = (artifactStats as unknown as { sub: Record<string, Record<string, number[]>> }).sub
const ROLES = rolesJson as unknown as { roles: Record<string, Record<Lang, string>>; chars: Record<string, string[]> }
const MAINS: Record<Slot, string[]> = {
  flower: ['hp'], plume: ['atk'], sands: ['hp_', 'atk_', 'def_', 'eleMas', 'enerRech_'],
  goblet: ['hp_', 'atk_', 'def_', 'eleMas', 'pyro_dmg_', 'hydro_dmg_', 'electro_dmg_', 'cryo_dmg_', 'anemo_dmg_', 'geo_dmg_', 'dendro_dmg_', 'physical_dmg_'],
  circlet: ['critRate_', 'critDMG_', 'hp_', 'atk_', 'def_', 'eleMas', 'heal_'],
}
const SUBS = ['critRate_', 'critDMG_', 'atk_', 'hp_', 'def_', 'eleMas', 'enerRech_', 'atk', 'hp', 'def']
const SLOT_NAME: Record<Slot, Record<Lang, string>> = { flower: { en: 'Flower', ru: 'Цветок' }, plume: { en: 'Plume', ru: 'Перо' }, sands: { en: 'Sands', ru: 'Часы' }, goblet: { en: 'Goblet', ru: 'Кубок' }, circlet: { en: 'Circlet', ru: 'Корона' } }
const MAX_LV: Record<number, number> = { 1: 4, 2: 4, 3: 12, 4: 16, 5: 20 }

/** a substat value (GOOD units) that n rolls of this rarity can give, for some n */
export function plausibleSub(rarity: number, key: string, value: number): boolean {
  const r = SUB[String(rarity)]?.[key]
  if (!r) return false
  const k = key.endsWith('_') ? 100 : 1
  for (let n = 1; n <= 6; n++) if (value >= n * r[0] * k - 0.11 && value <= n * r[r.length - 1] * k + 0.11) return true
  return false
}

export type Editing =
  | { kind: 'char'; item?: LibChar }
  | { kind: 'weapon'; item?: LibWeapon }
  | { kind: 'art'; item?: LibArt }
  | { kind: 'build'; item?: Build }

const ascFor = (level: number) => { const caps = [20, 40, 50, 60, 70, 80, 90]; let a = caps.findIndex((c) => level <= c); if (a === -1) a = 6; return Math.min(6, a + (caps[a] === level && a < 6 ? 1 : 0)) }

export function LibEditor({ lang, lib, editing, onSave, onDelete, onClose }: {
  lang: Lang; lib: Library; editing: Editing
  onSave: (lib: Library) => void; onDelete?: (lib: Library) => void; onClose: () => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  // a click outside (or Esc) closes the window and keeps its unsaved edits for this item (app/drafts.ts); Cancel, Save
  // and Remove throw them away
  const scope = `${editing.kind}:${editing.item?.id ?? 'new'}`
  const backdrop = useBackdropClose(onClose)
  const cancel = () => { dropDraft(scope); onClose() }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])
  const now = Date.now()
  const upsert = <K extends 'chars' | 'weapons' | 'arts' | 'builds'>(k: K, x: Library[K][number]) => {
    dropDraft(scope)
    const list = lib[k] as { id: string }[]
    const i = list.findIndex((y) => y.id === x.id)
    onSave({ ...lib, [k]: i >= 0 ? list.map((y, j) => (j === i ? x : y)) : [...list, x] })
  }
  const remove = <K extends 'chars' | 'weapons' | 'arts' | 'builds'>(k: K, id: string) => {
    dropDraft(scope)
    const next = { ...lib, [k]: (lib[k] as { id: string }[]).filter((y) => y.id !== id) } as Library
    // builds lose what was removed; a removed character takes its builds along
    next.builds = next.builds.filter((b) => b.charId !== id).map((b) => ({ ...b, weaponId: b.weaponId === id ? undefined : b.weaponId, arts: Object.fromEntries(Object.entries(b.arts).filter(([, a]) => a !== id)) }))
    onDelete?.(next)
  }
  const del = editing.item && onDelete && <button className="ghost danger" onClick={() => remove(({ char: 'chars', weapon: 'weapons', art: 'arts', build: 'builds' } as const)[editing.kind], editing.item!.id)}>{t('Remove', 'Удалить')}</button>

  return (
    <div className="import-dialog" role="dialog" aria-modal="true" {...backdrop}>
      <div className="import-box lib-editor">
        {editing.kind === 'char' && <CharForm t={t} lang={lang} lib={lib} item={editing.item} onSave={(x) => upsert('chars', { ...x, updatedAt: now })} del={del} scope={scope} onClose={cancel} />}
        {editing.kind === 'weapon' && <WeaponForm t={t} lang={lang} item={editing.item} onSave={(x) => upsert('weapons', { ...x, updatedAt: now })} del={del} scope={scope} onClose={cancel} />}
        {editing.kind === 'art' && <ArtForm t={t} lang={lang} item={editing.item} onSave={(x) => upsert('arts', { ...x, updatedAt: now })} del={del} scope={scope} onClose={cancel} />}
        {editing.kind === 'build' && <BuildForm t={t} lang={lang} lib={lib} item={editing.item} onSave={(x) => upsert('builds', { ...x, updatedAt: now })} del={del} scope={scope} onClose={cancel} />}
      </div>
    </div>
  )
}

type T = (en: string, ru: string) => string
const Actions = ({ t, ok, onOk, del, onClose }: { t: T; ok: boolean; onOk: () => void; del: React.ReactNode; onClose: () => void }) => (
  <div className="import-actions">{del}<span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button><button disabled={!ok} onClick={onOk}>{t('Save', 'Сохранить')}</button></div>
)

// ---- the forms' shared controls ----

const CAPS = [20, 40, 50, 60, 70, 80, 90]
/** the level cap a level sits under: at a cap, `asc` says whether the next ascension is done (80/80 or 80/90) */
const capOf = (level: number, asc: boolean, max: number) => {
  if (level > 90) return 100
  const i = CAPS.findIndex((c) => level <= c)
  const cap = CAPS[i] ?? 90
  return cap === level && asc && cap < Math.min(90, max) ? CAPS[i + 1] : cap
}

/** Level the way the game writes it (80/90): the ascension steps as chips, a slider for the levels between */
function LevelPick({ t, level, asc, max, onChange }: { t: T; level: number; asc: boolean; max: number; onChange: (level: number, asc: boolean) => void }) {
  const steps: [number, boolean][] = [[1, false], ...CAPS.filter((c) => c <= max).flatMap((c): [number, boolean][] => (c < Math.min(90, max) ? [[c, false], [c, true]] : [[c, true]])), ...(max > 90 ? [[95, true], [100, true]] as [number, boolean][] : [])]
  const same = (l: number, a: boolean) => l === level && (capOf(l, a, max) === capOf(level, asc, max))
  return (
    <div className="le-field">
      <span className="le-label">{t('Level', 'Уровень')} <b>{level}/{capOf(level, asc, max)}</b></span>
      <div className="le-chips">
        {steps.map(([l, a]) => <button key={`${l}-${a}`} type="button" className={same(l, a) ? 'on' : ''} aria-pressed={same(l, a)} onClick={() => onChange(l, a)}>{l}/{capOf(l, a, max)}</button>)}
      </div>
      <input type="range" min={1} max={max} value={level} aria-label={t('Level', 'Уровень')} onChange={(e) => onChange(+e.target.value, CAPS.includes(+e.target.value) ? asc : true)} />
    </div>
  )
}

/** a small set of values as a row of buttons (C0-C6, R1-R5, stars, talent levels) */
function Pips<V extends string | number>({ label, values, value, onChange, show, note, icon }: { label?: React.ReactNode; values: V[]; value: V; onChange: (v: V) => void; show?: (v: V) => React.ReactNode; note?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="le-field row">
      {icon}{label && <span className="le-label">{label}</span>}
      <div className="le-pips" role="group">
        {values.map((v) => <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{show ? show(v) : v}</button>)}
      </div>
      {note && <span className="le-note">{note}</span>}
    </div>
  )
}

/** the chosen thing at the top of a form, on its namecard, with the way back to the picker while it is being added */
function Chosen({ t, card, tile, name, sub, onBack }: { t: T; card?: string; tile: React.ReactNode; name: string; sub?: React.ReactNode; onBack?: () => void }) {
  return (
    <div className={`lib-card le-chosen ${cardTone(card) ? 'on-card' : ''}`} style={toneStyle(card)}>
      <CardBg id={card} />
      {tile}
      <div className="lib-main"><h3>{name}</h3>{sub && <p>{sub}</p>}</div>
      {onBack && <button type="button" className="ghost small" onClick={onBack}>{t('Change', 'Сменить')}</button>}
    </div>
  )
}

const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] as const
const WTYPES = ['sword', 'claymore', 'polearm', 'bow', 'catalyst'] as const
const has = (name: Record<Lang, string>, q: string) => !q || name.en.toLowerCase().includes(q) || name.ru.toLowerCase().includes(q)

/** the picker's bar: a search and the filters; the grid below it is the dialog's one scrolling part */
function PickBar({ t, q, setQ, children }: { t: T; q: string; setQ: (v: string) => void; children?: React.ReactNode }) {
  return (
    <div className="le-bar">
      <input className="picker-search" autoFocus placeholder={t('Search', 'Поиск')} value={q} onChange={(e) => setQ(e.target.value)} />
      {children}
    </div>
  )
}
const WeaponFilter = ({ wt, setWt }: { wt: string | null; setWt: (v: string | null) => void }) => (
  <div className="filter" role="group">
    {WTYPES.map((w) => <button key={w} type="button" className={`filter-btn ${wt === w ? 'on' : ''}`} aria-label={w} aria-pressed={wt === w} onClick={() => setWt(wt === w ? null : w)}><img src={imgUrl('ui', w)} alt="" width={24} height={24} /></button>)}
  </div>
)

// ---- a character ----

function CharForm({ t, lang, lib, item, onSave, del, scope, onClose }: { t: T; lang: Lang; lib: Library; item?: LibChar; onSave: (x: LibChar) => void; del: React.ReactNode; scope: string; onClose: () => void }) {
  const [key, setKey] = useDraft(scope, 'key', item ? siteKey(item) : '')
  const [level, setLevel] = useDraft(scope, 'level', item?.level ?? 90)
  const [asc, setAsc] = useDraft(scope, 'asc', item ? item.ascension >= ascFor(item.level) : true)
  const [cons, setCons] = useDraft(scope, 'cons', item?.constellation ?? 0)
  const [tal, setTal] = useDraft(scope, 'tal', item?.talent ?? { auto: 1, skill: 1, burst: 1 })
  const [q, setQ] = useState('')
  const [ele, setEle] = useState<string | null>(null)
  const [wt, setWt] = useState<string | null>(null)
  const c = CHARS.find((x) => x.key === key)
  const save = () => {
    const trav = key.startsWith('Traveler')
    onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, key: trav ? 'Traveler' : key, ...(trav ? { element: c!.element } : {}),
      level, ascension: asc ? ascFor(level) : Math.max(0, ascFor(level) - 1), constellation: cons, talent: tal })
  }
  if (!c) {
    // those already in the library are shown, dimmed: a character is added once (the Traveler: once for all elements)
    const owned = new Set(lib.chars.filter((x) => !x.gone).map((x) => x.key))
    const ql = q.trim().toLowerCase()
    const list = CHARS.filter((x) => (!ele || x.element === ele) && (!wt || x.weaponType === wt) && has(x.name, ql)).sort((a, b) => b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang))
    return (
      <>
        <h3>{t('Add a character', 'Добавить персонажа')}</h3>
        <PickBar t={t} q={q} setQ={setQ}>
          <div className="filter" role="group">
            {ELEMENTS.map((e) => <button key={e} type="button" className={`filter-btn ele-${e} ${ele === e ? 'on' : ''}`} aria-label={e} aria-pressed={ele === e} onClick={() => setEle(ele === e ? null : e)}><GameElement element={e} size={26} /></button>)}
          </div>
          <WeaponFilter wt={wt} setWt={setWt} />
        </PickBar>
        <div className="picker-grid le-grid">
          {list.map((x) => {
            const mine = owned.has(x.key.startsWith('Traveler') ? 'Traveler' : x.key)
            return (
              <button key={x.key} type="button" className={`pick rich ele-${x.element} r${x.rarity}`} disabled={mine} title={mine ? `${x.name[lang]}: ${t('already in the library', 'уже в библиотеке')}` : x.name[lang]} onClick={() => setKey(x.key)}>
                <span className="pick-art">
                  <img src={imgUrl('c', x.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                  <span className="pick-ele"><GameElement element={x.element} size={20} /></span>
                  <span className="pick-weapon"><img src={imgUrl('ui', x.weaponType)} alt="" width={16} height={16} /></span>
                  {mine && <span className="pick-flag" aria-hidden="true">✓</span>}
                  <span className="pick-stars" aria-hidden="true">{'★'.repeat(x.rarity)}</span>
                </span>
                <span className="pick-name">{x.name[lang]}</span>
                <span className="pick-roles">{(ROLES.chars[x.key] ?? []).map((r) => <img key={r} src={imgUrl('ui', `Role_${r}`)} alt={ROLES.roles[r]?.[lang]} title={ROLES.roles[r]?.[lang]} width={18} height={18} loading="lazy" />)}</span>
              </button>
            )
          })}
          {!list.length && <p className="empty-note">{t('Nobody found.', 'Никого не нашлось.')}</p>}
        </div>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button></div>
      </>
    )
  }
  const kit = getKit(key)
  const boost = (k: 'auto' | 'skill' | 'burst') => (kit && cons >= 3 && kit.c3 === k ? 3 : 0) + (kit && cons >= 5 && kit.c5 === k ? 3 : 0)
  const cap = capOf(level, asc, 100)
  const atCap = CAPS.includes(level)
  // the ascension phase the level and the switch give (0-6)
  const phase = asc ? ascFor(level) : Math.max(0, ascFor(level) - 1)
  return (
    <>
      <h3>{item ? t('Character', 'Персонаж') : t('Add a character', 'Добавить персонажа')}</h3>
      <div className={`le-body le-rich ele-${c.element}`}>
        {/* the character as on its card: the namecard, the portrait, what is set below at a glance */}
        <header className="le-hero">
          <CardBg id={key} />
          <div className="le-hero-facts">
            <h4><GameElement element={c.element} size={24} /> {c.name[lang]}</h4>
            <p className="le-hero-stars">{'★'.repeat(c.rarity)}</p>
            <dl>
              <div><dt>{t('Level', 'Уровень')}</dt><dd>{level}<small>/{cap}</small></dd></div>
              <div><dt>{t('Constellation', 'Созвездие')}</dt><dd>C{cons}</dd></div>
              <div><dt>{t('Talents', 'Таланты')}</dt><dd>{(['auto', 'skill', 'burst'] as const).map((k) => tal[k] + boost(k)).join(' / ')}</dd></div>
            </dl>
            {!item && <button type="button" className="ghost small" onClick={() => setKey('')}>{t('Change', 'Сменить')}</button>}
          </div>
          <img className="le-hero-art" src={imgUrl('cl', key)} alt="" draggable={false} />
        </header>

        <section className="le-sec">
          <h4 className="csec">{t('Level', 'Уровень')}</h4>
          <div className="le-level">
            <b className="le-big">{level}<small>/{cap}</small></b>
            {/* ascension phases, as the stars on the game's character screen; at a level cap the last one is a switch */}
            <span className="le-phases" title={t('Ascension phase', 'Фаза возвышения')}>
              {[1, 2, 3, 4, 5, 6].map((ph) => {
                const lit = ph <= phase
                const sw = atCap && ph === ascFor(level) && level < 90
                return sw
                  ? <button key={ph} type="button" className={lit ? 'lit' : ''} aria-pressed={lit} title={t('Ascended at this level', 'Возвышен на этом уровне')} onClick={() => setAsc(!asc)}>✦</button>
                  : <i key={ph} className={lit ? 'lit' : ''}>✦</i>
              })}
            </span>
            <div className="le-track">
              <input type="range" min={1} max={100} value={level} aria-label={t('Level', 'Уровень')} onChange={(e) => { const l = +e.target.value; setLevel(l); if (!CAPS.includes(l)) setAsc(true) }} />
              <div className="le-ticks">
                {[1, 20, 40, 50, 60, 70, 80, 90, 100].map((l) => <button key={l} type="button" className={l === level ? 'on' : ''} style={{ left: `${((l - 1) / 99) * 100}%` }} onClick={() => { setLevel(l); setAsc(true) }}>{l}</button>)}
              </div>
            </div>
          </div>
        </section>

        <section className="le-sec">
          <h4 className="csec">{t('Constellation', 'Созвездие')}</h4>
          <div className="le-cons" style={{ '--lit': cons ? (cons - 1) / 5 : 0 } as React.CSSProperties}>
            <b className="le-big">C{cons}</b>
            <div className="le-cons-chain" role="group">
              <span className="le-cons-line" aria-hidden="true" />
              {([1, 2, 3, 4, 5, 6] as const).map((i) => (
                <button key={i} type="button" className={i <= cons ? 'lit' : ''} aria-pressed={i <= cons} title={`C${i}`} onClick={() => setCons(cons === i ? i - 1 : i)}>
                  <TalentIcon char={key} cell={`constellation${i}`} size={46} element={c.element} />
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="le-sec">
          <h4 className="csec">{t('Talents', 'Таланты')}</h4>
          <div className="le-talents">
            {(['auto', 'skill', 'burst'] as const).map((k) => (
              <div key={k} className="le-talent">
                <TalentIcon char={key} cell={k} weaponType={c.weaponType} size={44} element={c.element} />
                <span className="le-talent-name">{{ auto: t('Normal Attack', 'Обычная атака'), skill: t('Elemental Skill', 'Элементальный навык'), burst: t('Elemental Burst', 'Взрыв стихии') }[k]}</span>
                <input type="range" min={1} max={10} value={tal[k]} aria-label={k} onChange={(e) => setTal({ ...tal, [k]: +e.target.value })} />
                <b className="le-big">{tal[k]}{boost(k) > 0 && <em title={t('With the constellation bonus', 'С бонусом созвездий')}>+{boost(k)}</em>}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
      <Actions t={t} ok onOk={save} del={del} onClose={onClose} />
    </>
  )
}

// ---- a weapon ----

function WeaponForm({ t, lang, item, onSave, del, scope, onClose }: { t: T; lang: Lang; item?: LibWeapon; onSave: (x: LibWeapon) => void; del: React.ReactNode; scope: string; onClose: () => void }) {
  const [key, setKey] = useDraft(scope, 'key', item?.key ?? '')
  const [level, setLevel] = useDraft(scope, 'level', item?.level ?? 90)
  const [asc, setAsc] = useDraft(scope, 'asc', item ? item.ascension >= ascFor(item.level) : true)
  const [ref, setRef] = useDraft(scope, 'ref', item?.refinement ?? 1)
  const [q, setQ] = useState('')
  const [wt, setWt] = useState<string | null>(null)
  const w = weapons[key]
  if (!w) {
    const ql = q.trim().toLowerCase()
    const list = Object.entries(weapons).filter(([, x]) => x.rarity >= 3 && (!wt || x.weaponType === wt) && has(x.name, ql)).sort((a, b) => b[1].rarity - a[1].rarity || a[1].name[lang].localeCompare(b[1].name[lang], lang))
    return (
      <>
        <h3>{t('Add a weapon', 'Добавить оружие')}</h3>
        <PickBar t={t} q={q} setQ={setQ}><WeaponFilter wt={wt} setWt={setWt} /></PickBar>
        <div className="picker-grid le-grid">
          {list.map(([k, x]) => (
            <button key={k} type="button" className={`pick r${x.rarity} weapon`} title={x.name[lang]} onClick={() => setKey(k)}>
              <span className="pick-art"><img src={imgUrl('w', k)} alt="" loading="lazy" decoding="async" draggable={false} /></span>
              <span className="pick-name">{x.name[lang]}</span>
            </button>
          ))}
          {!list.length && <p className="empty-note">{t('Nothing found.', 'Ничего не нашлось.')}</p>}
        </div>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button></div>
      </>
    )
  }
  return (
    <>
      <h3>{item ? t('Weapon', 'Оружие') : t('Add a weapon', 'Добавить оружие')}</h3>
      <div className="le-body">
        <Chosen t={t} card={weaponCard(key)} tile={<Tile src={imgUrl('w', key)} rarity={w.rarity} size={72} />} name={w.name[lang]} sub={<><span className={`stars r${w.rarity}`}>{'★'.repeat(w.rarity)}</span> {t('Lv.', 'Ур.')} {level}/{capOf(level, asc, 90)} · R{ref}</>} onBack={item ? undefined : () => setKey('')} />
        <LevelPick t={t} level={level} asc={asc} max={w.rarity >= 3 ? 90 : 70} onChange={(l, a) => { setLevel(l); setAsc(a) }} />
        <Pips label={t('Refinement', 'Пробуждение')} values={[1, 2, 3, 4, 5]} value={ref} onChange={setRef} show={(v) => `R${v}`} />
      </div>
      <Actions t={t} ok del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, key, level, ascension: asc ? ascFor(level) : Math.max(0, ascFor(level) - 1), refinement: ref, ...(item?.lock ? { lock: true } : {}) })} />
    </>
  )
}

// ---- an artifact ----

function ArtForm({ t, lang, item, onSave, del, scope, onClose }: { t: T; lang: Lang; item?: LibArt; onSave: (x: LibArt) => void; del: React.ReactNode; scope: string; onClose: () => void }) {
  const [setKey, setSet] = useDraft(scope, 'set', item?.setKey ?? '')
  const [slot, setSlot] = useDraft<Slot>(scope, 'slot', item?.slotKey ?? 'flower')
  const [rarity, setRarity0] = useDraft(scope, 'rarity', item?.rarity ?? 5)
  const [level, setLevel] = useDraft(scope, 'level', item?.level ?? 20)
  const [main, setMain] = useDraft(scope, 'main', item?.mainStatKey ?? 'hp')
  const [name, setName] = useDraft(scope, 'name', item?.name ?? '')
  const [tagIds, setTagIds] = useDraft<string[]>(scope, 'tags', item?.tags ?? [])
  const allTags = useArtTags()
  const [newTag, setNewTag] = useState('')
  const [q, setQ] = useState('')
  const [subs, setSubs] = useDraft<{ key: string; value: string }[]>(scope, 'subs', () => {
    const s = (item?.substats ?? []).map((x) => ({ key: x.key, value: String(x.value) }))
    while (s.length < 4) s.push({ key: '', value: '' })
    return s
  })
  const setRarity = (r: number) => { setRarity0(r); setLevel((l) => Math.min(l, MAX_LV[r])) }
  const mains = MAINS[slot]
  const mainOk = mains.includes(main) ? main : mains[0]
  const filled = subs.filter((s) => s.key && s.value)
  const bad = filled.filter((s) => !plausibleSub(rarity, s.key, parseFloat(s.value.replace(',', '.'))))
  const dup = new Set(filled.map((s) => s.key)).size !== filled.length || filled.some((s) => s.key === mainOk)
  const set = sets[setKey]
  if (!set) {
    const ql = q.trim().toLowerCase()
    const list = Object.entries(sets).filter(([, x]) => has(x.name, ql)).sort((a, b) => Math.max(...b[1].rarities) - Math.max(...a[1].rarities) || a[1].name[lang].localeCompare(b[1].name[lang], lang))
    return (
      <>
        <h3>{t('Add an artifact', 'Добавить артефакт')}</h3>
        <PickBar t={t} q={q} setQ={setQ} />
        <div className="picker-grid le-grid sets">
          {list.map(([k, x]) => (
            <button key={k} type="button" className={`pick r${Math.max(...x.rarities)} set`} title={x.name[lang]} onClick={() => { setSet(k); setRarity(Math.max(...x.rarities)); setLevel(MAX_LV[Math.max(...x.rarities)]) }}>
              <span className="pick-art"><ArtifactIcon set={k} size={96} /></span>
              <span className="pick-name">{x.name[lang]}</span>
            </button>
          ))}
          {!list.length && <p className="empty-note">{t('Nothing found.', 'Ничего не нашлось.')}</p>}
        </div>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button></div>
      </>
    )
  }
  return (
    <>
      <h3>{item ? t('Artifact', 'Артефакт') : t('Add an artifact', 'Добавить артефакт')}</h3>
      <div className="le-body">
        <Chosen t={t} tile={<span className={`tile r${rarity}`} style={{ width: 72, height: 72 }}><ArtifactIcon set={setKey} slot={slot} size={72} /></span>} name={set.name[lang]}
          sub={`${SLOT_NAME[slot][lang]} +${level} · ${STAT_LABEL[mainOk]?.[lang] ?? mainOk}`} onBack={() => setSet('')} />
        <div className="le-field">
          <span className="le-label">{t('Own name', 'Своё название')}</span>
          <input value={name} maxLength={40} placeholder={SLOT_NAME[slot][lang]} aria-label={t('Own name', 'Своё название')} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="le-field">
          <span className="le-label">{t('Tags', 'Теги')}</span>
          <div className="le-chips le-tags">
            {allTags.map((x) => { const on = tagIds.includes(x.id); return <button key={x.id} type="button" className={on ? 'on' : ''} aria-pressed={on} style={{ '--tag': x.color } as React.CSSProperties}
              onClick={() => setTagIds(on ? tagIds.filter((y) => y !== x.id) : [...tagIds, x.id])}><i className="le-tag-dot" />{x.name}</button> })}
            <input className="le-tag-new" value={newTag} maxLength={32} placeholder={t('New tag', 'Новый тег')} aria-label={t('New tag', 'Новый тег')} onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && newTag.trim()) { e.preventDefault(); const tg = addTag(newTag, TAG_PALETTE[allTags.length % TAG_PALETTE.length]); if (!tagIds.includes(tg.id)) setTagIds([...tagIds, tg.id]); setNewTag('') } }} />
          </div>
        </div>
        <div className="le-field row">
          <span className="le-label">{t('Slot', 'Слот')}</span>
          <div className="le-slots" role="group">
            {SLOTS.map((s) => <button key={s} type="button" className={`tile r${rarity} ${s === slot ? 'on' : ''}`} aria-pressed={s === slot} title={SLOT_NAME[s][lang]} onClick={() => setSlot(s)}><ArtifactIcon set={setKey} slot={s} size={46} /></button>)}
          </div>
          {set.rarities.length > 1 && <Pips values={[...set.rarities].sort((a, b) => b - a)} value={rarity} onChange={setRarity} show={(v) => `${v}★`} />}
        </div>
        <div className="le-field">
          <span className="le-label">{t('Level', 'Уровень')} <b>+{level}</b></span>
          <div className="le-chips">{[0, 4, 8, 12, 16, 20].filter((l) => l <= MAX_LV[rarity]).map((l) => <button key={l} type="button" className={l === level ? 'on' : ''} onClick={() => setLevel(l)}>+{l}</button>)}</div>
          <input type="range" min={0} max={MAX_LV[rarity]} value={level} aria-label={t('Level', 'Уровень')} onChange={(e) => setLevel(+e.target.value)} />
        </div>
        <div className="le-field">
          <span className="le-label">{t('Main stat', 'Основной стат')}</span>
          <div className="le-chips stats">{mains.map((k) => <button key={k} type="button" className={k === mainOk ? 'on' : ''} aria-pressed={k === mainOk} onClick={() => setMain(k)}><StatIcon stat={k} size={15} />{STAT_LABEL[k]?.[lang] ?? k}</button>)}</div>
        </div>
        <div className="le-field">
          <span className="le-label">{t('Substats', 'Дополнительные характеристики')}</span>
          <div className="le-subs">
            {subs.map((s, i) => (
              <div key={i}>
                <select value={s.key} aria-label={t('Substat', 'Характеристика')} onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}>
                  <option value="">—</option>{SUBS.filter((k) => k !== mainOk).map((k) => <option key={k} value={k}>{STAT_LABEL[k]?.[lang] ?? k}</option>)}
                </select>
                <input inputMode="decimal" placeholder={s.key.endsWith('_') ? '%' : '0'} value={s.value} aria-label={t('Value', 'Значение')} className={s.key && s.value && bad.includes(s) ? 'implausible' : ''}
                  onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
              </div>
            ))}
          </div>
          {bad.length > 0 && <p className="warn">{t('No number of rolls gives this value; check it (it is saved anyway).', 'Такое значение не даёт ни одно число роллов; проверь (сохранится всё равно).')}</p>}
          {dup && <p className="warn">{t('A substat repeats, or is the main stat.', 'Саб повторяется или совпадает с основным статом.')}</p>}
        </div>
      </div>
      <Actions t={t} ok={!dup} del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, setKey, slotKey: slot, rarity, level, mainStatKey: mainOk,
          substats: filled.map((s) => ({ key: s.key, value: parseFloat(s.value.replace(',', '.')) })), ...(item?.lock ? { lock: true } : {}),
          ...(name.trim() ? { name: name.trim() } : {}), ...(tagIds.length ? { tags: tagIds.filter((id) => allTags.some((x) => x.id === id)) } : {}) })} />
    </>
  )
}

// ---- a build ----

function BuildForm({ t, lang, lib, item, onSave, del, scope, onClose }: { t: T; lang: Lang; lib: Library; item?: Build; onSave: (x: Build) => void; del: React.ReactNode; scope: string; onClose: () => void }) {
  const [charId, setCharId] = useDraft(scope, 'char', item?.charId ?? '')
  const [name, setName] = useDraft(scope, 'name', item?.name ?? '')
  const [weaponId, setWeaponId] = useDraft(scope, 'weapon', item?.weaponId ?? '')
  const [arts, setArts] = useDraft<Partial<Record<Slot, string>>>(scope, 'arts', item?.arts ?? {})
  const [slot, setSlot] = useState<Slot>('flower')
  const ch = lib.chars.find((c) => c.id === charId)
  const key = ch ? (item?.charKey && ch.key === 'Traveler' ? item.charKey : siteKey(ch)) : ''
  const c = key ? CHARS.find((x) => x.key === key) : undefined
  if (!ch || !c) {
    const mine = lib.chars.filter((x) => !x.gone).map((x) => ({ x, c: CHARS.find((y) => y.key === siteKey(x)) })).filter((p) => p.c)
    return (
      <>
        <h3>{t('New build', 'Новая сборка')}</h3>
        <div className="picker-grid le-grid">
          {mine.map(({ x, c: cc }) => (
            <button key={x.id} type="button" className={`pick r${cc!.rarity}`} title={cc!.name[lang]} onClick={() => setCharId(x.id)}>
              <span className="pick-art">
                <img src={imgUrl('c', cc!.key)} alt="" loading="lazy" decoding="async" draggable={false} />
                <span className="pick-ele"><GameElement element={cc!.element} size={20} /></span>
              </span>
              <span className="pick-name">{cc!.name[lang]}<small className="pick-build">{t('Lv.', 'Ур.')} {x.level} · C{x.constellation}</small></span>
            </button>
          ))}
        </div>
        <div className="import-actions"><span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button></div>
      </>
    )
  }
  // pieces sorted by how much of the character's wanted substats they carry
  const pri = recFor(key).subs
  const score = (a: LibArt) => a.substats.reduce((s, x) => s + (pri.includes(x.key as never) ? (pri.length - pri.indexOf(x.key as never)) * x.value / (x.key.endsWith('_') ? 1 : 10) : 0), 0)
  const myWeapons = lib.weapons.filter((w) => !w.gone && weapons[w.key]?.weaponType === c.weaponType).sort((a, b) => weapons[b.key].rarity - weapons[a.key].rarity || b.level - a.level)
  const pieces = lib.arts.filter((a) => !a.gone && a.slotKey === slot).sort((a, b) => score(b) - score(a)).slice(0, 200)
  const fmt = (k: string, v: number) => (k.endsWith('_') ? `${v.toFixed(1)}%` : `${Math.round(v)}`)
  return (
    <>
      <h3>{item ? t('Build', 'Сборка') : t('New build', 'Новая сборка')}</h3>
      <div className="le-body">
        <Chosen t={t} card={key} tile={<Tile src={imgUrl('c', key)} rarity={c.rarity} size={72} />} name={c.name[lang]} sub={<>{t('Lv.', 'Ур.')} {ch.level} · C{ch.constellation}</>} onBack={item ? undefined : () => setCharId('')} />
        <label className="le-field"><span className="le-label">{t('Name', 'Название')}</span><input value={name} placeholder={t('e.g. "Abyss, ER sands"', 'например, «Бездна, часы ВЭ»')} onChange={(e) => setName(e.target.value)} /></label>
        <div className="le-field">
          <span className="le-label">{t('Weapon', 'Оружие')}</span>
          {myWeapons.length ? (
            <div className="le-weapons">
              {myWeapons.map((w) => (
                <button key={w.id} type="button" className={w.id === weaponId ? 'on' : ''} aria-pressed={w.id === weaponId} title={weapons[w.key].name[lang]} onClick={() => setWeaponId(w.id === weaponId ? '' : w.id)}>
                  <Tile src={imgUrl('w', w.key)} rarity={weapons[w.key].rarity} size={52} /><small>{w.level} · R{w.refinement}</small>
                </button>
              ))}
            </div>
          ) : <p className="le-none">{t('No weapon of this type in the library.', 'В библиотеке нет оружия этого типа.')}</p>}
        </div>
        <div className="le-field">
          <span className="le-label">{t('Artifacts', 'Артефакты')}</span>
          <div className="le-slots tabs" role="tablist">
            {SLOTS.map((s) => {
              const a = lib.arts.find((x) => x.id === arts[s])
              return (
                <button key={s} type="button" role="tab" aria-selected={s === slot} className={`tile ${a ? `r${a.rarity}` : 'none'} ${s === slot ? 'on' : ''}`} title={`${SLOT_NAME[s][lang]}${a ? `: ${sets[a.setKey]?.name[lang] ?? a.setKey}` : ''}`} onClick={() => setSlot(s)}>
                  {a ? <ArtifactIcon set={a.setKey} slot={s} size={46} /> : <small>{SLOT_NAME[s][lang]}</small>}
                </button>
              )
            })}
          </div>
          <div className="le-arts">
            {pieces.map((a) => (
              <button key={a.id} type="button" className={arts[slot] === a.id ? 'on' : ''} aria-pressed={arts[slot] === a.id} onClick={() => setArts({ ...arts, [slot]: arts[slot] === a.id ? undefined : a.id })}>
                <span className={`tile r${a.rarity}`} style={{ width: 40, height: 40 }}><ArtifactIcon set={a.setKey} slot={a.slotKey} size={40} /></span>
                <span className="le-art-main"><b>{sets[a.setKey]?.name[lang] ?? a.setKey}</b><span><i>+{a.level}</i> {STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey}</span></span>
                <span className="le-art-subs">{a.substats.map((s) => <span key={s.key} className={pri.includes(s.key as never) ? 'want' : ''}>{STAT_LABEL[s.key]?.[lang] ?? s.key} <b>{fmt(s.key, s.value)}</b></span>)}</span>
              </button>
            ))}
            {!pieces.length && <p className="le-none">{t('No piece for this slot in the library.', 'В библиотеке нет артефактов для этого слота.')}</p>}
          </div>
        </div>
      </div>
      <Actions t={t} ok del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), name, charId, charKey: key, weaponId: lib.weapons.some((w) => w.id === weaponId) ? weaponId : undefined, arts: Object.fromEntries(Object.entries(arts).filter(([, v]) => v && lib.arts.some((a) => a.id === v))), ...(item?.ingame ? { ingame: true } : {}), ...(item?.note ? { note: item.note } : {}), rev: (item?.rev ?? 0) + 1, updatedAt: 0 })} />
    </>
  )
}
