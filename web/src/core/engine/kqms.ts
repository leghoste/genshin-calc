// KQM Standard (KQMS) artifact assumptions.
// Substat values: average 5★ roll as published in the KQM Standards document.
// Main stats: 5★ +20 values from game data (Genshin Optimizer artifact tables).
import artifactStats from '../../data/artifactStats.json'
import type { ArtifactInput, Stats, SubKey } from './types'

export const KQMS_SUB: Record<SubKey, number> = {
  hp: 253.94,
  hp_: 0.0496,
  atk: 16.54,
  atk_: 0.0496,
  def: 19.68,
  def_: 0.062,
  eleMas: 19.82,
  enerRech_: 0.0551,
  critRate_: 0.0331,
  critDMG_: 0.0662,
}
export const SUB_KEYS = Object.keys(KQMS_SUB) as SubKey[]

/** Fixed rolls per substat and the liquid pool, as in KQMS. */
export const KQMS_FIXED_PER_SUB = 2
export const KQMS_LIQUID = 20
/** A substat can take at most 10 liquid rolls, minus 2 per main stat of the same type. */
export const KQMS_LIQUID_CAP = 10

const MAIN5 = (artifactStats.main as Record<string, Record<string, number[]>>)['5']
export const mainValue = (stat: string): number => MAIN5[stat]?.[20] ?? 0

export function liquidCap(art: Pick<ArtifactInput, 'sands' | 'goblet' | 'circlet'>, sub: SubKey): number {
  const mains = [art.sands, art.goblet, art.circlet].filter((m) => m === sub).length
  return KQMS_LIQUID_CAP - 2 * mains
}

/** Flat stats contributed by the five artifacts (mains + subs), before set bonuses. */
export function artifactStatsOf(art: ArtifactInput): Stats {
  if (art.real) return { ...(art.real as Stats) }
  const s: Stats = { hp: mainValue('hp'), atk: mainValue('atk') }
  for (const m of [art.sands, art.goblet, art.circlet]) s[m] = (s[m] ?? 0) + mainValue(m)
  for (const k of SUB_KEYS) {
    const rolls = KQMS_FIXED_PER_SUB + (art.liquid[k] ?? 0)
    s[k] = (s[k] ?? 0) + rolls * KQMS_SUB[k]
  }
  return s
}
