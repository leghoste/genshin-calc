// Enemies: a gallery with a card for the chosen enemy (RES per element, HP by level).
// Preview: names, RES and HP are the site's real enemy data; portraits are not in yet, so each card shows a mark of
// its family instead, and choosing an enemy as the calculator's target is still to be wired.
import { useMemo, useState } from 'react'
import type { Lang } from '../core/engine/types'
import { ENEMIES, openWorldHp, type EnemyData } from '../app/enemies'
import { ELEMENT_LABEL } from '../app/breakdown'
import { GameElement } from '../app/icons'
import { fmtInt } from '../app/i18n'
import { PageHead, Panel, Tabs } from './parts'

const FAMILY: Record<string, Record<Lang, string>> = {
  BOSS: { en: 'Bosses', ru: 'Боссы' }, ELEMENTAL: { en: 'Elemental beings', ru: 'Элементальные существа' }, HILICHURL: { en: 'Hilichurls', ru: 'Хиличурлы' },
  ABYSS: { en: 'The Abyss', ru: 'Орден Бездны' }, FATUI: { en: 'Fatui', ru: 'Фатуи' }, AUTOMATRON: { en: 'Automatons', ru: 'Автоматоны' },
  HUMAN: { en: 'Other human factions', ru: 'Другие группировки' }, BEAST: { en: 'Beasts', ru: 'Звери' },
}
const FAMILY_ORDER = ['BOSS', 'ELEMENTAL', 'HILICHURL', 'ABYSS', 'FATUI', 'AUTOMATRON', 'HUMAN', 'BEAST']
const ELEMENTS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo', 'physical'] as const

/** stand-in for a portrait: an original mark per family (no game art) */
function Mark({ family, size = 56 }: { family?: string; size?: number }) {
  const d: Record<string, string> = {
    BOSS: 'M6 34 L10 14 L18 24 L24 8 L30 24 L38 14 L42 34 Z',
    ELEMENTAL: 'M24 6 C34 18 38 24 38 30 A14 14 0 0 1 10 30 C10 24 14 18 24 6 Z',
    HILICHURL: 'M10 16 L24 8 L38 16 L36 34 L24 42 L12 34 Z M17 22 h5 v5 h-5 Z M26 22 h5 v5 h-5 Z',
    ABYSS: 'M24 6 L30 18 L42 24 L30 30 L24 42 L18 30 L6 24 L18 18 Z',
    FATUI: 'M8 14 C16 10 32 10 40 14 C40 28 34 38 24 42 C14 38 8 28 8 14 Z',
    AUTOMATRON: 'M24 6 L28 12 L35 10 L36 17 L42 20 L38 26 L42 32 L35 34 L34 41 L27 38 L24 44 L21 38 L14 41 L13 34 L6 32 L10 26 L6 20 L12 17 L13 10 L20 12 Z',
    HUMAN: 'M24 6 a8 8 0 1 1 0 16 a8 8 0 1 1 0 -16 Z M8 42 C8 30 16 26 24 26 C32 26 40 30 40 42 Z',
    BEAST: 'M10 12 L18 20 H30 L38 12 L36 28 C36 36 30 42 24 42 C18 42 12 36 12 28 Z',
  }
  return (
    <svg className="enemy-mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d={d[family ?? ''] ?? d.ABYSS} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

const resClass = (v: number) => (v >= 0.5 ? 'hi' : v > 0.1 ? 'mid' : v < 0.1 ? 'lo' : '')

export function Enemies({ lang }: { lang: Lang }) {
  const t = (en: string, ru: string) => (lang === 'ru' ? ru : en)
  const [family, setFamily] = useState('BOSS')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string>(ENEMIES.find((e) => e.type === 'BOSS')?.gcsim ?? ENEMIES[0].gcsim)
  const [level, setLevel] = useState(100)
  const ql = q.trim().toLowerCase()
  const list = useMemo(() => ENEMIES
    .filter((e) => (ql ? e.name.en.toLowerCase().includes(ql) || e.name.ru.toLowerCase().includes(ql) : (e.type ?? 'BEAST') === family))
    .sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang)), [family, ql, lang])
  const e: EnemyData | undefined = ENEMIES.find((x) => x.gcsim === sel)
  const counts = useMemo(() => Object.fromEntries(FAMILY_ORDER.map((f) => [f, ENEMIES.filter((x) => (x.type ?? 'BEAST') === f).length])), [])

  return (
    <>
      <PageHead title={t('Enemies', 'Противники')}
        lede={t('Who you are hitting: resistances and health of every enemy, to check damage against a real target.', 'По кому бьём: сопротивления и здоровье каждого противника, чтобы проверять урон на настоящей цели.')}
        note={t('Preview of the section. Names, RES and HP are real data (gcsim and Project Amber agree on them); portraits and choosing the enemy as the calculator\'s target are not in yet.', 'Макет раздела. Имена, сопротивления и HP настоящие (совпадают в gcsim и Project Amber); портретов и выбора врага целью в калькуляторе пока нет.')} />
      <div className="page-bar">
        <Tabs label={t('Family', 'Группа')} value={family} onChange={(f) => { setFamily(f); setQ('') }}
          tabs={FAMILY_ORDER.filter((f) => counts[f]).map((f) => ({ key: f, name: FAMILY[f][lang], count: counts[f] }))} />
        <input className="picker-search" placeholder={t('Search all enemies', 'Поиск по всем противникам')} value={q} onChange={(ev) => setQ(ev.target.value)} />
      </div>

      <div className="split-view">
        <Panel className="grid-panel">
          <div className="card-grid enemy-grid">
            {list.map((x) => (
              <button key={x.gcsim} className={`enemy-card ${sel === x.gcsim ? 'sel' : ''}`} onClick={() => setSel(x.gcsim)}>
                <span className="enemy-art"><Mark family={x.type} /></span>
                <span className="enemy-name">{x.name[lang]}</span>
                <span className="enemy-res">
                  {ELEMENTS.filter((el) => x.res[el] !== 0.1).slice(0, 4).map((el) => (
                    <span key={el} className={`res-chip ${resClass(x.res[el])}`}><GameElement element={el} size={14} />{Math.round(x.res[el] * 100)}%</span>
                  ))}
                </span>
              </button>
            ))}
            {!list.length && <p className="empty-note">{t('Nobody matches. Clear the search.', 'Никого не нашлось. Сбрось поиск.')}</p>}
          </div>
        </Panel>

        <aside className="detail">
          {e && (
            <Panel title={<><span className="enemy-art big"><Mark family={e.type} size={48} /></span><div><h3>{e.name[lang]}</h3><span className="hint">{FAMILY[e.type ?? 'BEAST']?.[lang]}</span></div></>}>
              <label className="level-row">
                <span>{t('Level', 'Уровень')} <b>{level}</b></span>
                <input type="range" min={1} max={100} value={level} onChange={(ev) => setLevel(+ev.target.value)} />
              </label>
              <dl className="facts">
                <div><dt>{t('HP in the open world', 'HP в открытом мире')}</dt><dd>{fmtInt(openWorldHp(e, level), lang)}</dd></div>
              </dl>
              <h4>{t('Resistances', 'Сопротивления')}</h4>
              <table className="res-table">
                <tbody>
                  {ELEMENTS.map((el) => (
                    <tr key={el}>
                      <td><GameElement element={el} size={18} /> {ELEMENT_LABEL[el][lang]}</td>
                      <td className="res-bar"><span className={resClass(e.res[el])} style={{ width: `${Math.min(100, Math.max(2, e.res[el] * 100))}%` }} /></td>
                      <td className={`num ${resClass(e.res[el])}`}>{Math.round(e.res[el] * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button disabled title={t('Coming with the section', 'Появится вместе с разделом')}>{t('Check damage on this enemy', 'Проверить урон на этом противнике')}</button>
              <p className="soon">{t('Abyss and Theater multiply HP by their own floor factors; those and shield or phase notes will be listed here.', 'Бездна и Театр умножают HP на свои коэффициенты этажей; они, а также заметки о щитах и фазах появятся здесь.')}</p>
            </Panel>
          )}
        </aside>
      </div>
    </>
  )
}
