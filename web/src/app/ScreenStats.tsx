// The slot's stat mode (KQM · Stats · Mine) and the Stats mode's inputs: the numbers of the game's character screen.
// Spec: specs/spec-stats-library.md §2. The engine side is core/engine/screen.ts.
import { useState } from 'react'
import type { Lang, MemberInput } from '../core/engine/types'
import { DMG_KEYS, modeOf, screenOf, whiteOf, withScreen, type StatMode } from '../core/engine/screen'
import { getCharacter } from '../core/engine/registry'
import { recFor } from '../core/recs'
import { fmtStat, STAT_LABEL } from './i18n'
import { StatIcon } from './icons'
import { WithBreakdown } from './StatBreakdown'

const T = {
  kqm: { en: 'KQM', ru: 'KQM' }, kqmHint: { en: 'Expert: KQM standard artifacts, 20 liquid substat rolls on top of 2 fixed ones of each', ru: 'Для знающих: артефакты по стандарту KQM, 20 «жидких» роллов поверх 2 фиксированных каждого саба' },
  screen: { en: 'Stats', ru: 'Цифры' }, screenHint: { en: 'Type the numbers of your character screen in the game; the weapon and the set still give their passives', ru: 'Введи цифры с экрана персонажа в игре; оружие и сет по-прежнему дают пассивки' },
  mine: { en: 'Mine', ru: 'Мои' }, mineHint: { en: 'Your own artifacts (GOOD import); the Allogenes library comes next', ru: 'Свои артефакты (импорт GOOD); библиотека «Аллогены» на подходе' },
  mineOff: { en: 'Import your characters (GOOD) to use your own artifacts', ru: 'Импортируй своих персонажей (GOOD), чтобы считать свои артефакты' },
  follows: { en: 'KQM standard numbers until you change one', ru: 'Цифры стандарта KQM, пока ты их не изменишь' },
  more: { en: 'More', ru: 'Ещё' },
  white: { en: 'base', ru: 'база' },
  refit: { en: 'The numbers follow the new gear (same artifacts).', ru: 'Цифры пересчитаны под новую экипировку (артефакты те же).' },
  keep: { en: 'Keep my numbers', ru: 'Оставить мои числа' },
  miss: { en: 'cannot reach', ru: 'не сходится' },
  green: { en: 'Artifacts and the rest', ru: 'Артефакты и прочее' },
} as const
const tt = (k: keyof typeof T, lang: Lang) => T[k][lang]

const MAIN = ['hp', 'atk', 'def', 'eleMas', 'critRate_', 'critDMG_', 'enerRech_']
const pct = (k: string) => k.endsWith('_')

/** KQM · Stats · Mine above the artifact block */
export function ModeSwitch({ m, lang, onChange }: { m: MemberInput; lang: Lang; onChange: (m: MemberInput) => void }) {
  const mode = modeOf(m)
  const hasMine = mode === 'mine'
  const to = (next: StatMode) => {
    if (next === mode) return
    const { real: _r, ...art } = m.artifacts; void _r
    if (next === 'kqm') onChange({ ...m, mode: 'kqm', screenLocked: undefined, artifacts: { ...art, liquid: Object.keys(art.liquid).length ? art.liquid : { ...recFor(m.key).liquid } } })
    // from imported artifacts the numbers stay (typed in as they are); from KQM the slot follows KQM until edited
    else if (next === 'screen') onChange(mode === 'mine' ? withScreen(m, screenOf(m)).m : { ...m, mode: 'screen', screenLocked: false, artifacts: { ...art, liquid: Object.keys(art.liquid).length ? art.liquid : { ...recFor(m.key).liquid } } })
  }
  return (
    <div className="mode-switch" role="radiogroup">
      {(['screen', 'kqm', 'mine'] as const).map((k) => (
        <button key={k} type="button" role="radio" aria-checked={mode === k} className={mode === k ? 'on' : ''}
          disabled={k === 'mine' && !hasMine} title={k === 'mine' && !hasMine ? tt('mineOff', lang) : tt(`${k}Hint` as keyof typeof T, lang)}
          onClick={() => to(k)}>{tt(k, lang)}</button>
      ))}
    </div>
  )
}

/** the character screen's numbers as inputs (Stats mode) */
export function ScreenInputs({ m, lang, onChange, keep, onKeep }: {
  m: MemberInput; lang: Lang; onChange: (m: MemberInput) => void
  /** the numbers before the last gear change, while the "keep my numbers" offer stands */
  keep: Record<string, number | undefined> | null
  onKeep: () => void
}) {
  const shown = screenOf(m)
  const white = whiteOf(m)
  const [more, setMore] = useState(false)
  const [draft, setDraft] = useState<{ k: string; v: string } | null>(null)
  const own = `${getCharacter(m.key).element}_dmg_`
  const extra = ['heal_', own, ...DMG_KEYS.filter((k) => k !== own)]
  const keys = [...MAIN, ...extra.filter((k) => more || k === own || (shown[k] ?? 0) > 1e-6)]
  // where the last typed numbers could not all be met (a capped converter, contradictory input)
  const [miss, setMiss] = useState<Record<string, number>>({})
  const commit = (k: string, raw: string) => {
    setDraft(null)
    const v = parseFloat(raw.replace(',', '.'))
    if (!Number.isFinite(v)) return
    const val = pct(k) ? v / 100 : v
    if (Math.abs(val - (shown[k] ?? 0)) < (pct(k) ? 5e-5 : 0.5)) return
    const r = withScreen(m, { ...shown, [k]: val })
    setMiss(r.miss)
    onChange(r.m)
  }
  const fmtIn = (k: string) => {
    const v = shown[k] ?? 0
    return pct(k) ? (Math.round(v * 1000) / 10).toString() : Math.round(v).toString()
  }
  return (
    <div className="screen-stats">
      {!m.screenLocked && <p className="screen-note">{tt('follows', lang)}</p>}
      {keep && <p className="screen-note refit">{tt('refit', lang)} <button type="button" className="small ghost" onClick={onKeep}>{tt('keep', lang)}</button></p>}
      <div className="screen-grid">
        {keys.map((k) => {
          const w = k === 'hp' || k === 'atk' || k === 'def' ? white[k] : undefined
          return (
            <WithBreakdown key={k} stat={k} total={shown[k] ?? 0} lang={lang} className="screen-row"
              parts={w !== undefined ? [{ source: 'base', v: w }, { source: 'other', label: tt('green', lang), v: (shown[k] ?? 0) - w }] : []}>
              <label>
                <span><StatIcon stat={k} size={13} /> {STAT_LABEL[k]?.[lang] ?? k}</span>
                <input inputMode="decimal" value={draft?.k === k ? draft.v : fmtIn(k)} aria-label={STAT_LABEL[k]?.[lang] ?? k}
                  onFocus={() => setDraft({ k, v: fmtIn(k) })} onChange={(e) => setDraft({ k, v: e.target.value })}
                  onBlur={(e) => commit(k, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
                {pct(k) && <i>%</i>}
              </label>
              {w !== undefined && <small className="white">{tt('white', lang)} {fmtStat(k, w, lang)} <b>+{fmtStat(k, Math.max(0, (shown[k] ?? 0) - w), lang)}</b></small>}
              {miss[k] !== undefined && <small className="warn">{tt('miss', lang)}: {miss[k]! > 0 ? '+' : ''}{fmtStat(k, miss[k]!, lang)}</small>}
            </WithBreakdown>
          )
        })}
      </div>
      <button type="button" className="small ghost" onClick={() => setMore(!more)}>{tt('more', lang)} {more ? '▴' : '▾'}</button>
    </div>
  )
}
