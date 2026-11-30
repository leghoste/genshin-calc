// Adding and editing library items by hand (spec §3.4): a character, a weapon, an artifact (set, slot, main stat, up
// to four substats, with a plausibility check of each substat against the game's roll values), and a build (a
// character, a weapon of its type, a piece for each slot, sorted by the character's substat priorities).
import { useState } from 'react'
import type { Lang } from '../core/engine/types'
import { getCharacter } from '../core/engine/registry'
import { recFor } from '../core/recs'
import { siteKey } from '../core/library/good'
import { newId, SLOTS, type Build, type LibArt, type LibChar, type Library, type LibWeapon, type Slot } from '../core/library/types'
import artifactStats from '../data/artifactStats.json'
import charIndex from '../data/characterIndex.json'
import weaponsJson from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import { STAT_LABEL } from '../app/i18n'

const CHARS = charIndex as { key: string; name: Record<Lang, string>; element: string; weaponType: string; rarity: number }[]
const weapons = weaponsJson as unknown as Record<string, { name: Record<Lang, string>; rarity: number; weaponType: string }>
const sets = setsJson as unknown as Record<string, { name: Record<Lang, string>; rarities: number[] }>
const SUB = (artifactStats as unknown as { sub: Record<string, Record<string, number[]>> }).sub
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

const num = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(+v || lo)))
const ascFor = (level: number) => { const caps = [20, 40, 50, 60, 70, 80, 90]; let a = caps.findIndex((c) => level <= c); if (a === -1) a = 6; return Math.min(6, a + (caps[a] === level && a < 6 ? 1 : 0)) }

export function LibEditor({ lang, lib, editing, onSave, onDelete, onClose }: {
  lang: Lang; lib: Library; editing: Editing
  onSave: (lib: Library) => void; onDelete?: (lib: Library) => void; onClose: () => void
}) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const now = Date.now()
  const upsert = <K extends 'chars' | 'weapons' | 'arts' | 'builds'>(k: K, x: Library[K][number]) => {
    const list = lib[k] as { id: string }[]
    const i = list.findIndex((y) => y.id === x.id)
    onSave({ ...lib, [k]: i >= 0 ? list.map((y, j) => (j === i ? x : y)) : [...list, x] })
  }
  const remove = <K extends 'chars' | 'weapons' | 'arts' | 'builds'>(k: K, id: string) => {
    const next = { ...lib, [k]: (lib[k] as { id: string }[]).filter((y) => y.id !== id) } as Library
    // builds lose what was removed; a removed character takes its builds along
    next.builds = next.builds.filter((b) => b.charId !== id).map((b) => ({ ...b, weaponId: b.weaponId === id ? undefined : b.weaponId, arts: Object.fromEntries(Object.entries(b.arts).filter(([, a]) => a !== id)) }))
    onDelete?.(next)
  }
  const del = editing.item && onDelete && <button className="ghost danger" onClick={() => remove(({ char: 'chars', weapon: 'weapons', art: 'arts', build: 'builds' } as const)[editing.kind], editing.item!.id)}>{t('Remove', 'Удалить')}</button>

  return (
    <div className="import-dialog" role="dialog" aria-modal="true">
      <div className="import-box lib-editor">
        {editing.kind === 'char' && <CharForm t={t} lang={lang} item={editing.item} onSave={(x) => upsert('chars', { ...x, updatedAt: now })} del={del} onClose={onClose} />}
        {editing.kind === 'weapon' && <WeaponForm t={t} lang={lang} item={editing.item} onSave={(x) => upsert('weapons', { ...x, updatedAt: now })} del={del} onClose={onClose} />}
        {editing.kind === 'art' && <ArtForm t={t} lang={lang} item={editing.item} onSave={(x) => upsert('arts', { ...x, updatedAt: now })} del={del} onClose={onClose} />}
        {editing.kind === 'build' && <BuildForm t={t} lang={lang} lib={lib} item={editing.item} onSave={(x) => upsert('builds', { ...x, updatedAt: now })} del={del} onClose={onClose} />}
      </div>
    </div>
  )
}

type T = (en: string, ru: string) => string
const Actions = ({ t, ok, onOk, del, onClose }: { t: T; ok: boolean; onOk: () => void; del: React.ReactNode; onClose: () => void }) => (
  <div className="import-actions">{del}<span className="bar-gap" /><button className="ghost" onClick={onClose}>{t('Cancel', 'Отмена')}</button><button disabled={!ok} onClick={onOk}>{t('Save', 'Сохранить')}</button></div>
)

function CharForm({ t, lang, item, onSave, del, onClose }: { t: T; lang: Lang; item?: LibChar; onSave: (x: LibChar) => void; del: React.ReactNode; onClose: () => void }) {
  const [key, setKey] = useState(item ? siteKey(item) : '')
  const [level, setLevel] = useState(item?.level ?? 90)
  const [asc, setAsc] = useState(item ? item.ascension >= ascFor(item.level) : true)
  const [cons, setCons] = useState(item?.constellation ?? 0)
  const [tal, setTal] = useState(item?.talent ?? { auto: 1, skill: 1, burst: 1 })
  const save = () => {
    const c = CHARS.find((x) => x.key === key)!
    const trav = key.startsWith('Traveler')
    onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, key: trav ? 'Traveler' : key, ...(trav ? { element: c.element } : {}),
      level, ascension: asc ? ascFor(level) : Math.max(0, ascFor(level) - 1), constellation: cons, talent: tal })
  }
  return (
    <>
      <h3>{item ? t('Character', 'Персонаж') : t('Add a character', 'Добавить персонажа')}</h3>
      <label>{t('Character', 'Персонаж')} <select value={key} disabled={!!item} onChange={(e) => setKey(e.target.value)}>
        <option value="">—</option>
        {[...CHARS].sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang)).map((c) => <option key={c.key} value={c.key}>{c.name[lang]}</option>)}
      </select></label>
      <div className="lib-form-row">
        <label>{t('Level', 'Уровень')} <input type="number" min={1} max={100} value={level} onChange={(e) => setLevel(num(e.target.value, 1, 100))} /></label>
        <label><input type="checkbox" checked={asc} onChange={(e) => setAsc(e.target.checked)} /> {t('ascended at this level', 'возвышен на этом уровне')}</label>
        <label>{t('Constellation', 'Созвездие')} <input type="number" min={0} max={6} value={cons} onChange={(e) => setCons(num(e.target.value, 0, 6))} /></label>
      </div>
      <div className="lib-form-row">
        {(['auto', 'skill', 'burst'] as const).map((k) => <label key={k}>{k === 'auto' ? t('Attack', 'Атака') : k === 'skill' ? t('Skill', 'Навык') : t('Burst', 'Взрыв')} <input type="number" min={1} max={10} value={tal[k]} onChange={(e) => setTal({ ...tal, [k]: num(e.target.value, 1, 10) })} /></label>)}
      </div>
      <Actions t={t} ok={!!key} onOk={save} del={del} onClose={onClose} />
    </>
  )
}

function WeaponForm({ t, lang, item, onSave, del, onClose }: { t: T; lang: Lang; item?: LibWeapon; onSave: (x: LibWeapon) => void; del: React.ReactNode; onClose: () => void }) {
  const [key, setKey] = useState(item?.key ?? '')
  const [level, setLevel] = useState(item?.level ?? 90)
  const [asc, setAsc] = useState(item ? item.ascension >= ascFor(item.level) : true)
  const [ref, setRef] = useState(item?.refinement ?? 1)
  return (
    <>
      <h3>{item ? t('Weapon', 'Оружие') : t('Add a weapon', 'Добавить оружие')}</h3>
      <label>{t('Weapon', 'Оружие')} <select value={key} disabled={!!item} onChange={(e) => setKey(e.target.value)}>
        <option value="">—</option>
        {Object.entries(weapons).filter(([, w]) => w.rarity >= 3).sort((a, b) => b[1].rarity - a[1].rarity || a[1].name[lang].localeCompare(b[1].name[lang], lang)).map(([k, w]) => <option key={k} value={k}>{'★'.repeat(w.rarity)} {w.name[lang]}</option>)}
      </select></label>
      <div className="lib-form-row">
        <label>{t('Level', 'Уровень')} <input type="number" min={1} max={90} value={level} onChange={(e) => setLevel(num(e.target.value, 1, 90))} /></label>
        <label><input type="checkbox" checked={asc} onChange={(e) => setAsc(e.target.checked)} /> {t('ascended at this level', 'возвышено на этом уровне')}</label>
        <label>{t('Refinement', 'Пробуждение')} <input type="number" min={1} max={5} value={ref} onChange={(e) => setRef(num(e.target.value, 1, 5))} /></label>
      </div>
      <Actions t={t} ok={!!key} del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, key, level, ascension: asc ? ascFor(level) : Math.max(0, ascFor(level) - 1), refinement: ref, ...(item?.lock ? { lock: true } : {}) })} />
    </>
  )
}

function ArtForm({ t, lang, item, onSave, del, onClose }: { t: T; lang: Lang; item?: LibArt; onSave: (x: LibArt) => void; del: React.ReactNode; onClose: () => void }) {
  const [setKey, setSet] = useState(item?.setKey ?? '')
  const [slot, setSlot] = useState<Slot>(item?.slotKey ?? 'flower')
  const [rarity, setRarity] = useState(item?.rarity ?? 5)
  const [level, setLevel] = useState(item?.level ?? 20)
  const [main, setMain] = useState(item?.mainStatKey ?? 'hp')
  const [subs, setSubs] = useState<{ key: string; value: string }[]>(() => {
    const s = (item?.substats ?? []).map((x) => ({ key: x.key, value: String(x.value) }))
    while (s.length < 4) s.push({ key: '', value: '' })
    return s
  })
  const mains = MAINS[slot]
  const mainOk = mains.includes(main) ? main : mains[0]
  const filled = subs.filter((s) => s.key && s.value)
  const bad = filled.filter((s) => !plausibleSub(rarity, s.key, parseFloat(s.value.replace(',', '.'))))
  const dup = new Set(filled.map((s) => s.key)).size !== filled.length || filled.some((s) => s.key === mainOk)
  return (
    <>
      <h3>{item ? t('Artifact', 'Артефакт') : t('Add an artifact', 'Добавить артефакт')}</h3>
      <label>{t('Set', 'Сет')} <select value={setKey} onChange={(e) => setSet(e.target.value)}>
        <option value="">—</option>
        {Object.entries(sets).sort((a, b) => a[1].name[lang].localeCompare(b[1].name[lang], lang)).map(([k, s]) => <option key={k} value={k}>{s.name[lang]}</option>)}
      </select></label>
      <div className="lib-form-row">
        <label>{t('Slot', 'Слот')} <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{SLOTS.map((s) => <option key={s} value={s}>{SLOT_NAME[s][lang]}</option>)}</select></label>
        <label>{t('Main stat', 'Основной стат')} <select value={mainOk} onChange={(e) => setMain(e.target.value)}>{mains.map((k) => <option key={k} value={k}>{STAT_LABEL[k]?.[lang] ?? k}</option>)}</select></label>
        <label>★ <input type="number" min={1} max={5} value={rarity} onChange={(e) => setRarity(num(e.target.value, 1, 5))} /></label>
        <label>+ <input type="number" min={0} max={MAX_LV[rarity]} value={level} onChange={(e) => setLevel(num(e.target.value, 0, MAX_LV[rarity]))} /></label>
      </div>
      {subs.map((s, i) => (
        <div key={i} className="lib-form-row">
          <select value={s.key} onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}>
            <option value="">—</option>{SUBS.map((k) => <option key={k} value={k}>{STAT_LABEL[k]?.[lang] ?? k}</option>)}
          </select>
          <input inputMode="decimal" placeholder={s.key.endsWith('_') ? '%' : ''} value={s.value} className={s.key && s.value && bad.includes(s) ? 'implausible' : ''}
            onChange={(e) => setSubs(subs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
        </div>
      ))}
      {bad.length > 0 && <p className="warn">{t('No number of rolls gives this value; check it (it is saved anyway).', 'Такое значение не даёт ни одно число роллов; проверь (сохранится всё равно).')}</p>}
      {dup && <p className="warn">{t('A substat repeats, or is the main stat.', 'Саб повторяется или совпадает с основным статом.')}</p>}
      <Actions t={t} ok={!!setKey && !dup} del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), src: item?.src ?? 'manual', updatedAt: 0, setKey, slotKey: slot, rarity, level, mainStatKey: mainOk,
          substats: filled.map((s) => ({ key: s.key, value: parseFloat(s.value.replace(',', '.')) })), ...(item?.lock ? { lock: true } : {}) })} />
    </>
  )
}

function BuildForm({ t, lang, lib, item, onSave, del, onClose }: { t: T; lang: Lang; lib: Library; item?: Build; onSave: (x: Build) => void; del: React.ReactNode; onClose: () => void }) {
  const [charId, setCharId] = useState(item?.charId ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [weaponId, setWeaponId] = useState(item?.weaponId ?? '')
  const [arts, setArts] = useState<Partial<Record<Slot, string>>>(item?.arts ?? {})
  const ch = lib.chars.find((c) => c.id === charId)
  const key = ch ? (item?.charKey && ch.key === 'Traveler' ? item.charKey : siteKey(ch)) : ''
  const c = key ? getCharacter(key) : null
  // pieces sorted by how much of the character's wanted substats they carry
  const pri = c ? recFor(key).subs : []
  const score = (a: LibArt) => a.substats.reduce((s, x) => s + (pri.includes(x.key as never) ? (pri.length - pri.indexOf(x.key as never)) * x.value / (x.key.endsWith('_') ? 1 : 10) : 0), 0)
  const name_ = (a: LibArt) => `${sets[a.setKey]?.name[lang] ?? a.setKey} +${a.level} · ${STAT_LABEL[a.mainStatKey]?.[lang] ?? a.mainStatKey} · ${a.substats.map((s) => `${STAT_LABEL[s.key]?.[lang] ?? s.key} ${s.value}`).join(', ')}`
  return (
    <>
      <h3>{item ? t('Build', 'Сборка') : t('New build', 'Новая сборка')}</h3>
      <label>{t('Character', 'Персонаж')} <select value={charId} disabled={!!item} onChange={(e) => setCharId(e.target.value)}>
        <option value="">—</option>
        {lib.chars.filter((x) => !x.gone).map((x) => { try { return <option key={x.id} value={x.id}>{getCharacter(siteKey(x)).name[lang]} · {t('Lv.', 'Ур.')} {x.level}</option> } catch { return null } })}
      </select></label>
      <label>{t('Name', 'Название')} <input value={name} placeholder={t('e.g. "Abyss, ER sands"', 'например, «Бездна, часы ВЭ»')} onChange={(e) => setName(e.target.value)} /></label>
      {c && (
        <>
          <label>{t('Weapon', 'Оружие')} <select value={weaponId} onChange={(e) => setWeaponId(e.target.value)}>
            <option value="">—</option>
            {lib.weapons.filter((w) => !w.gone && weapons[w.key]?.weaponType === c.weaponType).sort((a, b) => weapons[b.key].rarity - weapons[a.key].rarity).map((w) => <option key={w.id} value={w.id}>{weapons[w.key].name[lang]} · {t('Lv.', 'Ур.')} {w.level} R{w.refinement}</option>)}
          </select></label>
          {SLOTS.map((s) => (
            <label key={s}>{SLOT_NAME[s][lang]} <select value={arts[s] ?? ''} onChange={(e) => setArts({ ...arts, [s]: e.target.value || undefined })}>
              <option value="">—</option>
              {lib.arts.filter((a) => !a.gone && a.slotKey === s).sort((a, b) => score(b) - score(a)).slice(0, 200).map((a) => <option key={a.id} value={a.id}>{name_(a)}</option>)}
            </select></label>
          ))}
        </>
      )}
      <Actions t={t} ok={!!ch} del={del} onClose={onClose}
        onOk={() => onSave({ id: item?.id ?? newId(), name, charId, charKey: key, weaponId: weaponId || undefined, arts: Object.fromEntries(Object.entries(arts).filter(([, v]) => v)), ...(item?.ingame ? { ingame: true } : {}), ...(item?.note ? { note: item.note } : {}), rev: (item?.rev ?? 0) + 1, updatedAt: 0 })} />
    </>
  )
}
