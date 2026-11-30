// Enemies: the game's Living Beings archive as a gallery with a card for the chosen enemy: its numbers at a level,
// RES per element (by state where a shield, a stun or a phase changes it), immunities, elemental shields, the
// archive's text, and "check my team on it", which hands the enemy to the calculator. Data: app/enemyGallery.ts
// (docs/ENEMIES.md). Routes: #/enemies, #/enemies/<key>.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStickyBoth } from '../app/sticky'
import type { Element, Lang } from '../core/engine/types'
import { ABILITY_INFO, asTarget, GALLERY, GALLERY_NOTES, galleryEnemy, loadEnemyText, statsAt, type EnemyText, type GalleryEnemy, type Res } from '../app/enemyGallery'
import { ELEMENT_LABEL } from '../app/breakdown'
import { GameElement } from '../app/icons'
import { fmtInt } from '../app/i18n'
import { decodeState, encodeState, DEFAULT_ENEMY } from '../app/state'
import { PageHead } from './parts'
import { FadeImg } from '../app/namecards'
import { abilityEntry, enemyEntries, GlossLink, resEntry, shieldEntry, STATES_ENTRY } from '../app/glossary'
import { ENEMY_THEME } from '../app/enemyThemes'
import { CARD_TONE } from '../app/cardTones'
import { THEME_TONE } from '../app/weaponThemes'
import { rich } from '../app/Atlas'

const FAMILY_ORDER = ['BOSS', 'ELEMENTAL', 'HILICHURL', 'ABYSS', 'FATUI', 'AUTOMATRON', 'HUMAN', 'BEAST']
const ELEMENTS: Element[] = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo', 'physical']
const TIER: Record<string, Record<Lang, string>> = {
  common: { en: 'Common', ru: 'Обычный' }, elite: { en: 'Elite', ru: 'Элитный' }, boss: { en: 'Boss', ru: 'Босс' },
  weekly: { en: 'Weekly boss', ru: 'Еженедельный босс' }, quest: { en: 'Quest', ru: 'Квестовый' }, special: { en: 'Special', ru: 'Особый' },
}
const TIER_RANK: Record<string, number> = { weekly: 0, boss: 1, elite: 2, special: 3, quest: 4, common: 5 }
const img = (path: string) => `${import.meta.env.BASE_URL}img/${path}`
const resClass = (v: number | 'immune') => (v === 'immune' ? 'imm' : v >= 0.5 ? 'hi' : v > 0.1 ? 'mid' : v < 0.1 ? 'lo' : '')
const pct = (v: number | 'immune', lang: Lang) => (v === 'immune' ? (lang === 'ru' ? 'иммунитет' : 'immune') : `${Math.round(v * 100)}%`)

export function Enemies({ lang, route }: { lang: Lang; route: string }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const keyInRoute = decodeURIComponent(route.split('?')[0].split('/')[2] ?? '')
  const families = useMemo(() => FAMILY_ORDER.filter((f) => GALLERY.some((e) => e.family === f)).map((f) => ({ id: f, name: GALLERY.find((e) => e.family === f)!.familyName, n: GALLERY.filter((e) => e.family === f).length })), [])
  const chosen = galleryEnemy(keyInRoute)
  const [family, setFamily] = useState(chosen?.family ?? 'BOSS')
  const [q, setQ] = useState('')
  useEffect(() => { if (chosen) setFamily(chosen.family) }, [chosen])
  const sideRef = useRef<HTMLElement>(null)
  useStickyBoth(sideRef)
  const ql = q.trim().toLowerCase()
  const list = useMemo(() => GALLERY
    .filter((e) => (ql ? e.name.en.toLowerCase().includes(ql) || e.name.ru.toLowerCase().includes(ql) : e.family === family))
    .sort((a, b) => (TIER_RANK[a.tier ?? 'common'] ?? 9) - (TIER_RANK[b.tier ?? 'common'] ?? 9) || a.name[lang].localeCompare(b.name[lang], lang)), [family, ql, lang])
  // a card is always open: the one in the address, else the first of the list
  const e = chosen ?? list[0] ?? GALLERY[0]

  return (
    <>
      <PageHead title={t('Enemies', 'Противники')}
        lede={t('Who you are hitting: every enemy of the in-game archive with its resistances, health by level, shields and phases, to check damage against a real target.',
          'По кому бьём: все противники игрового архива с сопротивлениями, здоровьем по уровням, щитами и фазами, чтобы проверять урон на настоящей цели.')} />
      <div className="atlas-split open">
        <section className="atlas-list">
          <div className="atlas-filter">
            <nav className="atlas-tabs wrap" aria-label={t('Family', 'Группа')}>
              {families.map((f) => <a key={f.id} href="#/enemies" className={!ql && family === f.id ? 'on' : ''} onClick={(ev) => { ev.preventDefault(); setFamily(f.id); setQ('') }}>{f.name[lang]} <small>{f.n}</small></a>)}
            </nav>
            <input type="search" className="picker-search" placeholder={t('Search all enemies', 'Поиск по всем противникам')} value={q} onChange={(ev) => setQ(ev.target.value)} />
          </div>
          <ul className="atlas-grid enemy-tiles">
            {list.map((x) => (
              <li key={x.key}>
                <a href={`#/enemies/${x.key}`} className={x.key === e.key ? 'on' : ''} title={x.name[lang]}>
                  <span className={`tile enemy t-${x.tier ?? 'common'}`} style={{ width: 72, height: 72 }}><img src={img(x.img)} alt="" loading="lazy" decoding="async" draggable={false} /></span>
                  <span>{x.name[lang]}</span>
                </a>
              </li>
            ))}
            {!list.length && <li className="empty-note">{t('Nobody matches. Clear the search.', 'Никого не нашлось. Сбрось поиск.')}</li>}
          </ul>
        </section>
        <aside className="atlas-side enemy-side" ref={sideRef}>
          <EnemyCard key={e.key} e={e} lang={lang} />
        </aside>
      </div>
    </>
  )
}

function EnemyCard({ e, lang }: { e: GalleryEnemy; lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [level, setLevel] = useState(100)
  const [vi, setVi] = useState(e.primary)
  const [si, setSi] = useState(() => Math.max(0, e.states?.findIndex((s) => s.data) ?? 0))
  const [text, setText] = useState<EnemyText | null>(null)
  useEffect(() => { let live = true; loadEnemyText().then((all) => { if (live) setText(all[e.key] ?? null) }); return () => { live = false } }, [e.key])
  const v = e.variants[vi] ?? e.variants[e.primary]
  const st = statsAt(v, level)
  const state = e.states?.[si]
  const res: Res = state ? state.res : (v.res as Res)
  const stateName = (i: number) => { const s = e.states![i]; return `${s.table ? `${s.table[lang]}: ` : ''}${s.state[lang]}` }
  // hand the enemy to the calculator: its last team (kept for the tab) gets this target, level and HP
  const test = () => {
    const saved = sessionStorage.getItem('calcHash')
    const state0 = saved ? decodeState(saved) : null
    if (state0?.team) {
      const enemy = { ...asTarget({ ...DEFAULT_ENEMY, ...state0.team.enemy }, e, vi), level, hp: Math.round(st.hp) }
      const next = encodeState({ lang: state0.lang ?? lang, team: { ...state0.team, enemy }, pool: state0.pool ?? [] })
      sessionStorage.setItem('calcHash', next)
      location.hash = `#${next}`
    } else location.hash = '#'
  }
  // the namecard behind the card (app/enemyThemes.ts) and its tone for the frame, as on weapon cards
  const card = ENEMY_THEME[e.key]?.[0]
  const tone = card ? (CARD_TONE[card] ?? THEME_TONE[card]) : undefined
  return (
    <article className={`acard enemy t-${e.tier ?? 'common'} ${tone ? 'toned' : ''}`} style={tone ? ({ '--tone': tone } as React.CSSProperties) : undefined}>
      <h2 className="acard-title"><span>{e.name[lang]}</span>{e.since && <span className="acard-released" title={t('Game version it came out in', 'Версия игры, в которой появился')}>{e.since}</span>}</h2>
      <header className={`acard-head enemy-head ${card ? 'card' : ''}`}>
        {card && <FadeImg key={card} className="acard-bg" src={img(`n/${card}.webp`)} />}
        <div className="acard-facts">
          <p className="acard-type">{e.familyName[lang]}{e.tier && <> · {TIER[e.tier]?.[lang]}</>}</p>
          {/* as the game shows a boss: its name in battle (specialName: 'Stormterror Dvalin') and its title ('Howling
              Hurricane of Mondstadt', 'Eleventh of the Fatui Harbingers'); both used to collapse into one line, and the
              battle name won, so Childe, La Signora and Azhdaha showed their name twice and lost the title */}
          {[e.specialName, e.title].filter((x, i, a) => x && x[lang] !== e.name[lang] && a.findIndex((y) => y?.[lang] === x[lang]) === i).map((x) => (
            <p key={x![lang]} className="enemy-title">{x![lang]}</p>
          ))}
          <dl className="acard-stats">
            <div><dt>HP</dt><dd>{fmtInt(st.hp, lang)}</dd></div>
            {st.atk !== undefined && <div><dt>{t('ATK', 'Атака')}</dt><dd>{fmtInt(st.atk, lang)}</dd></div>}
            {st.def !== undefined && <div><dt>{t('DEF', 'Защита')}</dt><dd>{fmtInt(st.def, lang)}</dd></div>}
          </dl>
        </div>
        <FadeImg className="enemy-portrait" src={img(e.imgLarge)} />
      </header>
      <div className="acard-body">
        <div className="acard-level">
          <span className="acard-lv">{t('Lv.', 'Ур.')} {level}</span>
          <input type="range" min={1} max={110} value={level} aria-label={t('Level', 'Уровень')} onChange={(ev) => setLevel(+ev.target.value)} />
          {e.variants.length > 1 && (
            <select aria-label={t('Variant', 'Вариант')} title={t('Variant: phases, quest and Local Legend versions have their own numbers', 'Вариант: у фаз, квестовых версий и местных легенд свои числа')} value={vi} onChange={(ev) => setVi(+ev.target.value)}>
              {e.variants.map((x, i) => <option key={i} value={i}>{t('Variant', 'Вариант')} {i + 1}{i === e.primary ? t(' (open world)', ' (открытый мир)') : ''}{x.event ? t(' (event)', ' (событие)') : ''}</option>)}
            </select>
          )}
        </div>

        <section>
          <div className="enemy-res-head">
            <h3 className="csec">{t('Resistances', 'Сопротивления')}</h3>
            {e.states && e.states.length > 1 && <GlossLink id={STATES_ENTRY} lang={lang} className="gloss-q">?</GlossLink>}
            {e.states && e.states.length > 1 && (
              <select aria-label={t('State', 'Состояние')} value={si} onChange={(ev) => setSi(+ev.target.value)}>
                {e.states.map((_, i) => <option key={i} value={i}>{stateName(i)}</option>)}
              </select>
            )}
          </div>
          <div className="enemy-res">
            {ELEMENTS.map((el) => {
              const r = e.immune?.includes(el) ? 'immune' : res[el]
              return (
                <GlossLink key={el} id={resEntry(r)} lang={lang} className={resClass(r)} title={ELEMENT_LABEL[el][lang]}>
                  <GameElement element={el} size={22} />
                  <b>{pct(r, lang)}</b>
                  <span className="res-bar"><i style={{ width: `${r === 'immune' ? 100 : Math.min(100, Math.max(3, r * 50))}%` }} /></span>
                </GlossLink>
              )
            })}
          </div>
          {state && !state.data && e.states!.some((s) => s.data) && <p className="hint-line">{GALLERY_NOTES.states?.[lang] ?? t('The calculator counts with the game data\'s numbers; other states are from the wiki.', 'Калькулятор считает по числам из данных игры; остальные состояния взяты с вики.')}</p>}
        </section>

        {(e.shields?.length || e.abilities?.length) ? (
          <section>
            <h3 className="csec">{t('Shields and abilities', 'Щиты и особенности')}</h3>
            <ul className="enemy-tags">
              {e.shields?.map((s, i) => <li key={`s${i}`} className="shield"><GlossLink id={shieldEntry(e.key)} lang={lang}><GameElement element={s.element} size={16} /> {s.name ?? t('Shield', 'Щит')}{s.gauge !== null && <small> {s.gauge}U</small>}</GlossLink></li>)}
              {e.abilities?.map((a, i) => <li key={`a${i}`}><GlossLink id={abilityEntry(a.en)} lang={lang} title={ABILITY_INFO[a.en]?.[lang]}>{a[lang]}</GlossLink></li>)}
            </ul>
          </section>
        ) : null}

        {enemyEntries(e.key).length > 0 && (
          <section>
            <h3 className="csec">{t('Mechanics', 'Механики')}</h3>
            <ul className="gl-links">{enemyEntries(e.key).map((x) => <li key={x.id}><a href={`#/glossary/${x.id}`}>{x.name[lang]}</a><span>{x.short[lang]}</span></li>)}</ul>
          </section>
        )}

        <button onClick={test}>{t('Check my team on this enemy', 'Проверить мой отряд на этом противнике')}</button>

        {text?.description?.[lang] && (
          <details className="acard-more" open>
            <summary>{t('From the archive', 'Из архива')}</summary>
            <p className="atlas-text enemy-desc">{rich(text.description[lang])}</p>
            {text.tips?.[lang]?.length ? <ul className="enemy-tips">{text.tips[lang]!.map((x, i) => <li key={i}>{rich(x)}</li>)}</ul> : null}
          </details>
        )}
        {e.wikiNotes?.length ? (
          <details className="acard-more">
            <summary>{t('Notes on resistances', 'Заметки о сопротивлениях')}</summary>
            {e.wikiNotes.map((n, i) => <p key={i} className="atlas-text">{n[lang]}</p>)}
          </details>
        ) : null}
        <p className="soon">{GALLERY_NOTES.abyssHp?.[lang]}</p>
      </div>
    </article>
  )
}
