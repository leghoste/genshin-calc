// Progress of a simulation run (Max, 4 Dec 2026: the results jumping in during a gcsim run looked like a bug). A run
// has stages: loading gcsim (the first time), gcsim's single pass and its looped run, this engine on gcsim's log, and
// the page taking the new rotation. The bar fills toward each stage's end over the time that stage took last time
// (kept in this browser), so it moves steadily without looping, and jumps on when a stage ends early.
import type { CSSProperties } from 'react'
import type { Lang } from '../core/engine/types'

export type SimStage = 'load' | 'single' | 'loop' | 'engine' | 'page'
export interface SimProgress { stage: SimStage; from: number; to: number; ms: number }

const SHARE: Record<SimStage, number> = { load: 30, single: 15, loop: 30, engine: 15, page: 10 }
const DEFAULT_MS: Record<SimStage, number> = { load: 4000, single: 700, loop: 1800, engine: 900, page: 500 }
const KEY = 'simStageMs'

const LABEL: Record<SimStage, Record<Lang, string>> = {
  load: { en: 'loading gcsim', ru: 'загружаю gcsim' },
  single: { en: 'gcsim: one pass', ru: 'gcsim: проход ротации' },
  loop: { en: 'gcsim: rotation on repeat', ru: 'gcsim: ротация по кругу' },
  engine: { en: 'this site’s engine on the run', ru: 'наш движок на прогоне' },
  page: { en: 'updating the results', ru: 'обновляю результаты' },
}

const remembered = (): Partial<Record<SimStage, number>> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }

/** The stages of one run: their place on the bar and how long each is expected to take. */
export function simPlan(withLoad: boolean): { stage: SimStage; from: number; to: number; ms: number }[] {
  const stages: SimStage[] = withLoad ? ['load', 'single', 'loop', 'engine', 'page'] : ['single', 'loop', 'engine', 'page']
  const total = stages.reduce((a, s) => a + SHARE[s], 0)
  const ms = remembered()
  let at = 0
  return stages.map((stage) => { const from = at; at += (SHARE[stage] / total) * 100; return { stage, from, to: at, ms: ms[stage] ?? DEFAULT_MS[stage] } })
}

/** remember how long a stage took (a running average, so one slow run does not stick) */
export function noteStage(stage: SimStage, ms: number) {
  const m = remembered()
  m[stage] = Math.round(m[stage] ? m[stage]! * 0.6 + ms * 0.4 : ms)
  try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* private mode */ }
}

/** let the browser paint the bar before the next piece of work (the engine's part runs on this thread) */
export const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)))

/** The bar: each stage is a CSS animation (played once, not looped) from the stage's start to just short of its end,
 * over the stage's expected time; the next stage starts a new one from where it begins. The label names the stage.
 * `slim` is the thin variant along the bottom of the results' head. */
export function SimProgressBar({ p, lang, slim }: { p: SimProgress | null; lang: Lang; slim?: boolean }) {
  if (!p) return null
  const to = p.to >= 100 ? 100 : p.from + (p.to - p.from) * 0.92
  const style = { '--from': `${p.from}%`, '--to': `${to}%`, animationDuration: `${Math.max(1, p.ms)}ms` } as CSSProperties
  return (
    <div className={`sim-progress${slim ? ' slim' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.from)} aria-label={LABEL[p.stage][lang]}>
      <div className="track"><i key={`${p.stage}:${p.from}`} style={style} /></div>
      {!slim && <span>{lang === 'ru' ? 'Пересчёт' : 'Recalculating'}: {LABEL[p.stage][lang]}…</span>}
    </div>
  )
}
