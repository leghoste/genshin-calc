// Atlas: a card for every weapon, artifact set and character — the game's own text, numbers by level, and the mechanics
// this site checked with their sources (app/atlasNotes.ts). Reached from the main menu and from the calculator's info
// buttons (#/atlas/<kind>/<key> opens the card directly).
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from '../core/engine/types'
import { ascensionFor, charBaseStats, weaponBaseStats, type Leveled } from '../core/stats'
import { Mark } from './Brand'
import { MainNav, ScopeStub } from './MainNav'
import { ArtifactIcon, GameElement, imgUrl, Tile } from './icons'
import { fmtStat, STAT_LABEL } from './i18n'
import { ATLAS_NOTES } from './atlasNotes'
import { RECS } from '../core/recs'
import weaponsSlim from '../data/weapons.json'
import setsJson from '../data/artifactSets.json'
import charIndex from '../data/characterIndex.json'

type Kind = 'weapons' | 'sets' | 'chars'
type Text = Record<Lang, string>
interface WeaponFull extends Leveled { key: string; name: Text; weaponType: string; rarity: number; refinementBonus?: Record<string, number[]>; passiveName?: Text; passive?: Record<Lang, string[]> }
interface SetData { name: Text; rarities: number[]; setNum: number[]; effects?: Record<Lang, Record<string, string>> }
interface CharIdx { key: string; name: Text; element: string; region?: string | null; weaponType: string; rarity: number }
interface Row { label: Text; encoding: string; parts: { index: number; format: string; values: number[] }[] }
interface CharFull extends Leveled { key: string; name: Text; talents: Record<string, { name: Text; rows: Row[] } | undefined>; passives: Record<string, { name: Text; description: Text } | undefined> }

const WEAPONS = weaponsSlim as unknown as Record<string, WeaponFull>
const SETS = setsJson as unknown as Record<string, SetData>
const CHARS = charIndex as unknown as CharIdx[]
// the texts the calculator does not need come in their own chunks, when a card asks for them
const loadWeaponTexts = () => import('../data/weapons.json?atlas').then((m) => m.default as unknown as Record<string, WeaponFull>)
const charLoaders = import.meta.glob('../data/characters/*.json', { query: '?atlas', import: 'default' })
const loadChar = (key: string) => (charLoaders[`../data/characters/${key}.json`]?.() as Promise<CharFull> | undefined)

const T = {
  title: { en: 'Atlas', ru: 'Атлас' },
  weapons: { en: 'Weapons', ru: 'Оружие' },
  sets: { en: 'Artifact sets', ru: 'Сеты артефактов' },
  chars: { en: 'Characters', ru: 'Персонажи' },
  search: { en: 'Search', ru: 'Поиск' },
  all: { en: 'All', ru: 'Все' },
  back: { en: '← All', ru: '← Ко всем' },
  level: { en: 'Level', ru: 'Уровень' },
  baseStats: { en: 'Stats by level', ru: 'Статы по уровням' },
  passive: { en: 'Passive', ru: 'Пассивка' },
  refinement: { en: 'Refinement', ru: 'Пробуждение' },
  effects: { en: 'Set bonuses', ru: 'Бонусы сета' },
  pieces: { en: '{n} pieces', ru: '{n} предмета' },
  rarity: { en: 'Rarity', ru: 'Редкость' },
  mechanics: { en: 'Mechanics checked by this site', ru: 'Механики, проверенные сайтом' },
  sources: { en: 'Sources', ru: 'Источники' },
  recommendedFor: { en: 'In the KQM guides of', ru: 'Рекомендуют в гайдах KQM для' },
  talents: { en: 'Talents', ru: 'Таланты' },
  talentLevel: { en: 'Talent level', ru: 'Уровень таланта' },
  passives: { en: 'Passive talents', ru: 'Пассивные таланты' },
  constellations: { en: 'Constellations', ru: 'Созвездия' },
  loading: { en: 'Loading…', ru: 'Загрузка…' },
  intro: { en: 'Every weapon, artifact set and character: the game\'s text, numbers by level, and the mechanics this site checked against its sources.', ru: 'Всё оружие, сеты артефактов и персонажи: текст игры, числа по уровням и механики, которые сайт проверил по источникам.' },
} satisfies Record<string, Text>
const t = (lang: Lang, k: keyof typeof T, vars?: Record<string, string | number>) => Object.entries(vars ?? {}).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), T[k][lang])

const WTYPE: Record<string, Text> = { sword: { en: 'Sword', ru: 'Одноручный меч' }, claymore: { en: 'Claymore', ru: 'Двуручный меч' }, polearm: { en: 'Polearm', ru: 'Древковое' }, bow: { en: 'Bow', ru: 'Лук' }, catalyst: { en: 'Catalyst', ru: 'Катализатор' } }
const LEVELS = [1, 20, 40, 50, 60, 70, 80, 90]

/** the game's markup (<strong>, <pyro>…, \n) as text with spans; anything else is plain text */
function rich(s: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /<(\/?)(\w+)>/g
  let last = 0, cls: string | null = null, buf = ''
  const push = () => { if (buf) out.push(cls ? <span key={out.length} className={`rt-${cls}`}>{buf}</span> : buf); buf = '' }
  for (let m; (m = re.exec(s)); ) {
    buf += s.slice(last, m.index); last = m.index + m[0].length
    push(); cls = m[1] ? null : m[2]
  }
  buf += s.slice(last); push()
  const lines: ReactNode[] = []
  out.forEach((n, i) => {
    if (typeof n !== 'string') { lines.push(n); return }
    n.split('\n').forEach((p, j) => { if (j) lines.push(<br key={`${i}-${j}`} />); lines.push(p) })
  })
  return lines
}

export function Atlas({ lang, route }: { lang: Lang; route: string }) {
  const [, , kindRaw, key] = route.split('/') // "/atlas/<kind>/<key>"
  const kind: Kind = kindRaw === 'sets' || kindRaw === 'chars' ? kindRaw : 'weapons'
  useEffect(() => { document.documentElement.lang = lang; document.title = `${t(lang, 'title')} — Nukvah` }, [lang])
  return (
    <div className="app atlas">
      <header className="top">
        <div className="brand">
          <Mark size={44} />
          <div><h1>Nukvah</h1><p>{t(lang, 'title')}</p></div>
          <MainNav lang={lang} current="atlas" />
        </div>
        <div className="top-actions">
        <ScopeStub lang={lang} />
        <div className="lang" role="group" aria-label="Language">
          {(['ru', 'en'] as const).map((l) => <button key={l} className={l === lang ? 'on' : ''} onClick={() => { localStorage.setItem('lang', l); window.dispatchEvent(new Event('hashchange')) }}>{l.toUpperCase()}</button>)}
        </div>
        </div>
      </header>
      <nav className="atlas-tabs">
        {(['weapons', 'sets', 'chars'] as const).map((k) => <a key={k} href={`#/atlas/${k}`} className={k === kind ? 'on' : ''}>{t(lang, k)}</a>)}
      </nav>
      {key ? <Card lang={lang} kind={kind} id={decodeURIComponent(key)} /> : <List lang={lang} kind={kind} />}
    </div>
  )
}

function List({ lang, kind }: { lang: Lang; kind: Kind }) {
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const items = useMemo(() => {
    const all = kind === 'weapons'
      ? Object.values(WEAPONS).map((w) => ({ key: w.key, name: w.name, rarity: w.rarity, type: w.weaponType, icon: imgUrl('w', w.key) }))
      : kind === 'sets'
        ? Object.entries(SETS).map(([k, s]) => ({ key: k, name: s.name, rarity: Math.max(...s.rarities), type: '', icon: '' }))
        : CHARS.map((c) => ({ key: c.key, name: c.name, rarity: c.rarity, type: c.element, icon: imgUrl('c', c.key) }))
    const needle = q.trim().toLowerCase()
    return all.filter((x) => (!type || x.type === type) && (!needle || x.name.en.toLowerCase().includes(needle) || x.name.ru.toLowerCase().includes(needle)))
      .sort((a, b) => b.rarity - a.rarity || a.name[lang].localeCompare(b.name[lang], lang))
  }, [kind, q, type, lang])
  const types = kind === 'weapons' ? Object.keys(WTYPE) : kind === 'chars' ? ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'] : []
  return (
    <section className="atlas-list">
      <p className="atlas-intro">{t(lang, 'intro')}</p>
      <div className="atlas-filter">
        <input type="search" placeholder={t(lang, 'search')} value={q} onChange={(e) => setQ(e.target.value)} />
        {types.length > 0 && (
          <div className="atlas-types">
            <button className={!type ? 'on' : ''} onClick={() => setType('')}>{t(lang, 'all')}</button>
            {types.map((x) => <button key={x} className={type === x ? 'on' : ''} onClick={() => setType(x)}>{kind === 'weapons' ? WTYPE[x][lang] : <GameElement element={x} size={18} />}</button>)}
          </div>
        )}
      </div>
      <ul className="atlas-grid">
        {items.map((x) => (
          <li key={x.key}>
            <a href={`#/atlas/${kind}/${x.key}`} title={x.name[lang]}>
              {kind === 'sets' ? <span className="tile r5" style={{ width: 64, height: 64 }}><ArtifactIcon set={x.key} size={64} /></span> : <Tile src={x.icon} rarity={x.rarity} size={64} />}
              <span>{x.name[lang]}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Notes({ lang, id }: { lang: Lang; id: string }) {
  const notes = ATLAS_NOTES[id]
  if (!notes?.length) return null
  return (
    <section className="atlas-notes">
      <h3>{t(lang, 'mechanics')}</h3>
      {notes.map((n, i) => (
        <div key={i} className="atlas-note">
          <p>{n[lang]}</p>
          <p className="atlas-src">{t(lang, 'sources')}: {n.sources.map((s, j) => <span key={j}>{j ? ', ' : ''}{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a> : s.label}</span>)}</p>
        </div>
      ))}
    </section>
  )
}

/** characters whose KQM guide lists this weapon or set */
function RecommendedFor({ lang, kind, id }: { lang: Lang; kind: 'weapons' | 'sets'; id: string }) {
  const who = Object.entries(RECS).filter(([, r]) => (kind === 'weapons' ? r.weapons : r.sets).includes(id)).map(([k]) => CHARS.find((c) => c.key === k)).filter(Boolean) as CharIdx[]
  if (!who.length) return null
  return (
    <section>
      <h3>{t(lang, 'recommendedFor')}</h3>
      <ul className="atlas-who">{who.map((c) => <li key={c.key}><a href={`#/atlas/chars/${c.key}`}><img src={imgUrl('s', c.key)} alt="" width={28} height={28} />{c.name[lang]}</a></li>)}</ul>
    </section>
  )
}

function StatTable({ lang, obj, levels, isChar }: { lang: Lang; obj: Leveled; levels: number[]; isChar?: boolean }) {
  const rows = levels.map((l) => ({ l, s: (isChar ? charBaseStats : weaponBaseStats)(obj, l, ascensionFor(l, false)) }))
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.s)))].filter((k) => rows.some((r) => r.s[k]))
  return (
    <table className="atlas-table">
      <thead><tr><th>{t(lang, 'level')}</th>{keys.map((k) => <th key={k}>{STAT_LABEL[k]?.[lang] ?? k}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.l}><td>{r.l}</td>{keys.map((k) => <td key={k} className="num">{fmtStat(k, r.s[k] ?? 0, lang)}</td>)}</tr>)}</tbody>
    </table>
  )
}

function Card({ lang, kind, id }: { lang: Lang; kind: Kind; id: string }) {
  if (kind === 'weapons') return <WeaponCard lang={lang} id={id} />
  if (kind === 'sets') return <SetCard lang={lang} id={id} />
  return <CharCard lang={lang} id={id} />
}

function Missing({ lang, kind }: { lang: Lang; kind: Kind }) {
  return <p className="atlas-intro"><a href={`#/atlas/${kind}`}>{t(lang, 'back')}</a> · {lang === 'ru' ? 'Не найдено' : 'Not found'}</p>
}

function WeaponCard({ lang, id }: { lang: Lang; id: string }) {
  const w = WEAPONS[id]
  const [full, setFull] = useState<WeaponFull | null>(null)
  const [r, setR] = useState(0)
  useEffect(() => { loadWeaponTexts().then((all) => setFull(all[id] ?? null)) }, [id])
  if (!w) return <Missing lang={lang} kind="weapons" />
  return (
    <article className="atlas-card">
      <a className="atlas-back" href="#/atlas/weapons">{t(lang, 'back')}</a>
      <header className="atlas-head">
        <Tile src={imgUrl('w', id)} rarity={w.rarity} size={96} />
        <div>
          <h2>{w.name[lang]}</h2>
          <p><span className={`stars r${w.rarity}`}>{'★'.repeat(w.rarity)}</span> · {WTYPE[w.weaponType]?.[lang] ?? w.weaponType}</p>
        </div>
      </header>
      {full?.passive && full.passive[lang]?.some(Boolean) && (
        <section>
          <h3>{t(lang, 'passive')}: {full.passiveName?.[lang]}</h3>
          <div className="atlas-refine" role="tablist" aria-label={t(lang, 'refinement')}>
            {[0, 1, 2, 3, 4].map((i) => <button key={i} role="tab" aria-selected={r === i} className={r === i ? 'on' : ''} onClick={() => setR(i)}>R{i + 1}</button>)}
          </div>
          <p className="atlas-text">{rich(full.passive[lang][r] ?? '')}</p>
        </section>
      )}
      {!full && <p className="hint-line">{t(lang, 'loading')}</p>}
      <section><h3>{t(lang, 'baseStats')}</h3><StatTable lang={lang} obj={w} levels={LEVELS} /></section>
      <Notes lang={lang} id={`weapon:${id}`} />
      <RecommendedFor lang={lang} kind="weapons" id={id} />
    </article>
  )
}

function SetCard({ lang, id }: { lang: Lang; id: string }) {
  const s = SETS[id]
  if (!s) return <Missing lang={lang} kind="sets" />
  return (
    <article className="atlas-card">
      <a className="atlas-back" href="#/atlas/sets">{t(lang, 'back')}</a>
      <header className="atlas-head">
        <span className="atlas-pieces">{(['flower', 'plume', 'sands', 'goblet', 'circlet'] as const).map((sl) => <span key={sl} className="tile r5" style={{ width: 56, height: 56 }}><ArtifactIcon set={id} slot={sl} size={56} /></span>)}</span>
        <div>
          <h2>{s.name[lang]}</h2>
          <p>{t(lang, 'rarity')}: {s.rarities.map((x) => `${x}★`).join(', ')}</p>
        </div>
      </header>
      <section>
        <h3>{t(lang, 'effects')}</h3>
        {Object.entries(s.effects?.[lang] ?? {}).map(([n, txt]) => <p key={n} className="atlas-text"><b>{t(lang, 'pieces', { n })}:</b> {rich(txt)}</p>)}
      </section>
      <Notes lang={lang} id={`set:${id}`} />
      <RecommendedFor lang={lang} kind="sets" id={id} />
    </article>
  )
}

/** a talent row at a level: the encoding's {{i, …}} filled with part i's value (percent rows in %) */
function rowText(r: Row, lv: number) {
  return r.encoding.replace(/\{\{(\d+)[^}]*\}\}/g, (_, i) => {
    const p = r.parts.find((x) => x.index === +i)
    const v = p?.values[Math.min(lv, p.values.length) - 1]
    if (v === undefined) return '—'
    return p!.format === 'percent' ? (Math.round(v * 1000) / 10).toString() : (Math.round(v * 100) / 100).toString()
  })
}

function CharCard({ lang, id }: { lang: Lang; id: string }) {
  const c = CHARS.find((x) => x.key === id)
  const [full, setFull] = useState<CharFull | null>(null)
  const [lv, setLv] = useState(10)
  useEffect(() => { setFull(null); loadChar(id)?.then(setFull) }, [id])
  if (!c) return <Missing lang={lang} kind="chars" />
  const rec = RECS[id]
  return (
    <article className="atlas-card">
      <a className="atlas-back" href="#/atlas/chars">{t(lang, 'back')}</a>
      <header className="atlas-head">
        <Tile src={imgUrl('c', id)} rarity={c.rarity} size={96} />
        <div>
          <h2>{c.name[lang]}</h2>
          <p><GameElement element={c.element} size={18} /> <span className={`stars r${c.rarity}`}>{'★'.repeat(c.rarity)}</span> · {WTYPE[c.weaponType]?.[lang] ?? c.weaponType}</p>
          {rec?.src && <p><a href={rec.src} target="_blank" rel="noreferrer">KQM</a></p>}
        </div>
      </header>
      {!full ? <p className="hint-line">{t(lang, 'loading')}</p> : (
        <>
          <section><h3>{t(lang, 'baseStats')}</h3><StatTable lang={lang} obj={full} levels={LEVELS} isChar /></section>
          <section>
            <h3>{t(lang, 'talents')}</h3>
            <label className="atlas-lv">{t(lang, 'talentLevel')}: <input type="range" min={1} max={15} value={lv} onChange={(e) => setLv(+e.target.value)} /> <b>{lv}</b></label>
            {(['auto', 'skill', 'burst'] as const).map((k) => full.talents[k] && (
              <div key={k} className="atlas-talent">
                <h4>{full.talents[k]!.name[lang]}</h4>
                <table className="atlas-table"><tbody>{full.talents[k]!.rows.map((r, i) => <tr key={i}><td>{r.label[lang]}</td><td className="num">{rowText(r, lv)}</td></tr>)}</tbody></table>
              </div>
            ))}
          </section>
          {(['passives', 'constellations'] as const).map((sec) => {
            const keys = sec === 'passives' ? ['passive1', 'passive2', 'passive3', 'passive'] : [1, 2, 3, 4, 5, 6].map((n) => `constellation${n}`)
            const items = keys.map((k) => [k, full.passives?.[k]] as const).filter(([, v]) => v && v.name[lang])
            if (!items.length) return null
            return (
              <section key={sec}>
                <h3>{t(lang, sec)}</h3>
                {items.map(([k, v]) => <div key={k} className="atlas-passive"><h4>{sec === 'constellations' ? `C${k.slice(-1)} · ` : ''}{v!.name[lang]}</h4><p className="atlas-text">{rich(v!.description[lang] ?? '')}</p></div>)}
              </section>
            )
          })}
        </>
      )}
      <Notes lang={lang} id={`char:${id}`} />
    </article>
  )
}
