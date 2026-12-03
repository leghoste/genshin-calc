// A library build as a calculator slot (spec §3.2): the character (level, ascension, constellation, talents), the
// weapon, and the artifacts as the engine takes them: sets counted over the pieces, the three main stats, and `real`,
// the sum of the pieces' main stats and substats in the engine's fractions. A build with fewer than five pieces counts
// only the ones it has: nothing is filled in from the KQM standard.
import artifactStats from '../../data/artifactStats.json'
import type { MemberInput } from '../engine/types'
import { ascensionFor } from '../stats'
import { SLOTS, type Build, type LibArt, type Library } from './types'

const MAIN = (artifactStats as unknown as { main: Record<string, Record<string, number[]>> }).main

/** a piece's Crit Value in percent, 2 × CRIT Rate + CRIT DMG over its substats and its main stat, so a crit circlet
 * counts too (Max, 3 Dec 2026: all of the CV) */
export function critValue(a: LibArt): number {
  let cv = 0
  for (const s of a.substats) cv += s.key === 'critRate_' ? 2 * s.value : s.key === 'critDMG_' ? s.value : 0
  const main = a.mainStatKey === 'critRate_' || a.mainStatKey === 'critDMG_' ? MAIN[String(a.rarity)]?.[a.mainStatKey]?.[a.level] ?? 0 : 0
  return cv + (a.mainStatKey === 'critRate_' ? 2 : 1) * main * 100
}

/** the engine's artifact input for some pieces */
export function artifactsOf(pieces: LibArt[]): MemberInput['artifacts'] {
  const count: Record<string, number> = {}
  const real: Record<string, number> = {}
  const mains: Partial<Record<'sands' | 'goblet' | 'circlet', string>> = {}
  for (const a of pieces) {
    count[a.setKey] = (count[a.setKey] ?? 0) + 1
    const main = MAIN[String(a.rarity)]?.[a.mainStatKey]?.[a.level]
    if (main !== undefined) real[a.mainStatKey] = (real[a.mainStatKey] ?? 0) + main
    if (a.slotKey === 'sands' || a.slotKey === 'goblet' || a.slotKey === 'circlet') mains[a.slotKey] = a.mainStatKey
    // GOOD gives percentage substats in percent (CRIT Rate 3.9), the engine in fractions
    for (const s of a.substats) real[s.key] = (real[s.key] ?? 0) + (s.key.endsWith('_') ? s.value / 100 : s.value)
  }
  const sets: Record<string, number> = {}
  for (const [k, n] of Object.entries(count)) if (n >= 2) sets[k] = n >= 4 ? 4 : 2
  return { sets, sands: mains.sands ?? 'atk_', goblet: mains.goblet ?? 'atk_', circlet: mains.circlet ?? 'critRate_', liquid: {}, real }
}

export interface BuildSlot {
  member: MemberInput
  /** slots of the build without a piece */
  missing: string[]
  /** the build's weapon is not in the library (or none): the character's default weapon stands in */
  noWeapon: boolean
}

export function buildToMember(b: Build, lib: Library, fallbackWeapon: MemberInput['weapon']): BuildSlot | null {
  const c = lib.chars.find((x) => x.id === b.charId)
  if (!c) return null
  const w = b.weaponId ? lib.weapons.find((x) => x.id === b.weaponId) : undefined
  const pieces = SLOTS.map((s) => (b.arts[s] ? lib.arts.find((a) => a.id === b.arts[s]) : undefined))
  const member: MemberInput = {
    key: b.charKey,
    level: c.level,
    ...(c.ascension < ascensionFor(c.level) ? { ascended: false } : {}),
    constellation: c.constellation,
    // GOOD talent levels are without the C3/C5 boosts, as this site's are
    talents: { ...c.talent },
    weapon: w ? { key: w.key, level: w.level, refinement: w.refinement, ...(w.ascension < ascensionFor(w.level) ? { ascended: false } : {}) } : fallbackWeapon,
    artifacts: artifactsOf(pieces.filter((a): a is LibArt => !!a)),
    mode: 'mine',
  }
  return { member, missing: SLOTS.filter((_, i) => !pieces[i]), noWeapon: !w }
}
