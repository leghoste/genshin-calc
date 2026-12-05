// Library artifacts as the optimizer's rows: slot index, set, main stat and a stat vector (main + substats, engine
// fractions) in the scenario's key order. The same sums as library/build.ts artifactsOf, piece by piece.
import artifactStats from '../../data/artifactStats.json'
import { SLOTS, type LibArt } from '../library/types'
import type { VecKeys } from './compile'

const MAIN = (artifactStats as unknown as { main: Record<string, Record<string, number[]>> }).main

export interface Piece {
  id: string
  /** index into SLOTS */
  slot: number
  set: string
  main: string
  level: number
  rarity: number
  v: Float64Array
}

export function pieceOf(a: LibArt, keys: VecKeys): Piece {
  const v = new Float64Array(keys.length)
  const at = (k: string) => keys.indexOf(k)
  const main = MAIN[String(a.rarity)]?.[a.mainStatKey]?.[a.level]
  if (main !== undefined && at(a.mainStatKey) >= 0) v[at(a.mainStatKey)] += main
  for (const s of a.substats) {
    const i = at(s.key)
    if (i >= 0) v[i] += s.key.endsWith('_') ? s.value / 100 : s.value
  }
  return { id: a.id, slot: SLOTS.indexOf(a.slotKey), set: a.setKey, main: a.mainStatKey, level: a.level, rarity: a.rarity, v }
}

export interface PoolFilter {
  /** lowest level a piece may have (0..20) */
  minLevel?: number
  /** lowest rarity (default 4: 1-3★ pieces never make a build worth showing) */
  minRarity?: number
  /** main stats allowed on sands, goblet, circlet (any when empty) */
  mains?: Partial<Record<'sands' | 'goblet' | 'circlet', string[]>>
  /** piece ids that must not be used */
  exclude?: Set<string>
  /** only pieces with one of these tags; none of these tags */
  tagsAny?: string[]
  tagsNone?: string[]
  /** only locked pieces */
  lockedOnly?: boolean
}

export function filterPool(arts: LibArt[], f: PoolFilter = {}): LibArt[] {
  const minRarity = f.minRarity ?? 4
  return arts.filter((a) => {
    if (a.gone) return false
    if (a.rarity < minRarity) return false
    if ((a.level ?? 0) < (f.minLevel ?? 0)) return false
    if (f.exclude?.has(a.id)) return false
    if (f.lockedOnly && !a.lock) return false
    if (f.tagsAny?.length && !a.tags?.some((t) => f.tagsAny!.includes(t))) return false
    if (f.tagsNone?.length && a.tags?.some((t) => f.tagsNone!.includes(t))) return false
    const allowed = a.slotKey === 'sands' || a.slotKey === 'goblet' || a.slotKey === 'circlet' ? f.mains?.[a.slotKey] : undefined
    if (allowed?.length && !allowed.includes(a.mainStatKey)) return false
    return true
  })
}
