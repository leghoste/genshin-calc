// Base stats from level curves, the same way Genshin Optimizer computes them.
import curves from '../data/curves.json'

export interface LvlCurve {
  key: string
  base: number
  curve: string
}

export interface Leveled {
  lvlCurves: LvlCurve[]
  ascensionBonus: Record<string, number[]>
  /** level-independent flat stats (characters only) */
  baseStats?: Record<string, number>
}

type CurveTable = Record<string, number[]>
const charCurves = curves.char as CurveTable
const weaponCurves = curves.weapon as CurveTable

/** Ascension phase for a level; `ascended` picks the upper phase at 20/40/50/60/70/80. */
export function ascensionFor(level: number, ascended = true): number {
  const caps = [20, 40, 50, 60, 70, 80, 90]
  let a = caps.findIndex((c) => level <= c)
  if (a === -1) a = 6
  if (ascended && caps[a] === level && a < 6) a += 1
  return Math.min(a, 6)
}

/** the ascension phase of a character or weapon (ascended: false is the game's 80/80, 70/70...; default ascended) */
export const ascOf = (x: { level: number; ascended?: boolean }) => ascensionFor(x.level, x.ascended ?? true)

function compute(obj: Leveled, table: CurveTable, level: number, ascension: number): Record<string, number> {
  const out: Record<string, number> = { ...(obj.baseStats ?? {}) }
  for (const c of obj.lvlCurves) {
    out[c.key] = (out[c.key] ?? 0) + c.base * table[c.curve][level]
  }
  for (const [k, arr] of Object.entries(obj.ascensionBonus)) {
    // 1★/2★ weapons have fewer ascension phases: clamp to the last one
    out[k] = (out[k] ?? 0) + (arr[Math.min(ascension, arr.length - 1)] ?? 0)
  }
  return out
}

export const charBaseStats = (c: Leveled, level: number, ascension = ascensionFor(level)) =>
  compute(c, charCurves, level, ascension)

export const weaponBaseStats = (w: Leveled, level: number, ascension = ascensionFor(level)) =>
  compute(w, weaponCurves, level, ascension)
