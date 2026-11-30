// The "Stats" mode (spec-stats-library §2): the player types what the game's character screen shows, and the engine
// finds the artifacts' sum (ArtifactInput.real) for which its own character screen gives exactly those numbers. Base
// HP/ATK/DEF stay the character's and the weapon's (Bennett, Noblesse and every "% of base ATK" buff read them), the
// weapon's stat, the 2-piece set stat and the static passives stay the engine's, so nothing is counted twice and a
// passive that converts one stat into another (Engulfing Lightning, Homa, Raiden A4...) is solved for, not doubled.
import { computeTeamStats, condDefaults, condKey, memberBase, teamBuffs } from './aggregate'
import { getCharacter } from './registry'
import type { Buff, MemberInput, Stats } from './types'

export type StatMode = NonNullable<MemberInput['mode']>

/** what the player sees on the character's Attributes screen (fractions for % stats, as everywhere in the engine) */
export type ScreenStats = Partial<Record<string, number>>

export const DMG_KEYS = ['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro', 'physical'].map((e) => `${e}_dmg_`)
/** the stats on the screen, in the game's order: the main seven, Healing Bonus, the character's own element's DMG
 * bonus, then the other elements' and Physical */
export const screenKeys = (m: MemberInput): string[] => {
  const own = `${getCharacter(m.key).element}_dmg_`
  return ['hp', 'atk', 'def', 'eleMas', 'critRate_', 'critDMG_', 'enerRech_', 'heal_', own, ...DMG_KEYS.filter((k) => k !== own)]
}

/** the slot's stat mode: undefined is KQM (old links), or Mine for imported artifacts */
export const modeOf = (m: MemberInput): StatMode => m.mode ?? (m.artifacts.real ? 'mine' : 'kqm')

/** The character screen as this engine computes it: the character alone, the buffs the screen shows (Buff.screen:
 * by default those without a condition), the elemental resonance only when the slot says its numbers were read in its
 * team (`team`, the whole party, with m.screenInTeam). */
export function shownStats(m: MemberInput, team?: MemberInput[]): Stats {
  const solo = { members: [m], active: 0, conds: {} as Record<string, boolean | number | string | undefined>, enemy: { level: 100, res: 0.1 } }
  const onScreen = (b: Buff) => b.screen ?? !b.cond
  const defaults = condDefaults(solo)
  for (const k of Object.keys(defaults)) solo.conds[k] = false
  // a buff with a condition that the screen shows: its condition at its default
  for (const { owner, buff } of teamBuffs(solo)) if (buff.screen && buff.cond) { const k = condKey(solo, owner, buff.cond.id); solo.conds[k] = defaults[k] }
  return computeTeamStats(solo, { only: onScreen, resonanceOf: m.screenInTeam && team?.length ? team : undefined }).total[0]
}

/** the white (base) part of HP, ATK and DEF: character and weapon at their level and ascension */
export const whiteOf = (m: MemberInput) => memberBase(m).base

export interface Fit {
  /** the artifacts' sum that gives the screen: flat hp/atk/def, other stats as they are */
  real: Stats
  /** screen minus what the fit gives, per stat, where it is not met (a capped converter, contradictory input) */
  miss: Record<string, number>
}

const TOL = 1e-4

/** Fixed-point fit: X(n+1) = X(n) + (screen - shown(real = X(n))). Converters have a slope below 1, so 3-6 rounds do. */
export function fitScreen(m: MemberInput, screen: ScreenStats, team?: MemberInput[], rounds = 20): Fit {
  const keys = screenKeys(m).filter((k) => screen[k] !== undefined)
  const at = (real: Stats) => shownStats({ ...m, artifacts: { ...m.artifacts, real } }, team)
  const real: Stats = {}
  let shown = at(real)
  for (let i = 0; i < rounds; i++) {
    let done = true
    for (const k of keys) {
      const d = (screen[k] as number) - (shown[k] ?? 0)
      if (Math.abs(d) > TOL * Math.max(1, Math.abs(screen[k] as number))) done = false
      real[k] = (real[k] ?? 0) + d
    }
    if (done) break
    shown = at(real)
  }
  shown = at(real)
  const miss: Record<string, number> = {}
  for (const k of keys) {
    const d = (screen[k] as number) - (shown[k] ?? 0)
    if (Math.abs(d) > 1e-3 * Math.max(1, Math.abs(screen[k] as number))) miss[k] = d
  }
  for (const k of Object.keys(real)) if (Math.abs(real[k]!) < 1e-9) delete real[k]
  return { real, miss }
}

/** the screen of a slot as it is now (KQM artifacts, or its fitted ones) */
export function screenOf(m: MemberInput, team?: MemberInput[]): ScreenStats {
  const s = shownStats(m, team)
  return Object.fromEntries(screenKeys(m).map((k) => [k, s[k] ?? 0]))
}

/** the slot with the screen typed in: Stats mode, locked, artifacts replaced by the fit */
export function withScreen(m: MemberInput, screen: ScreenStats, team?: MemberInput[]): { m: MemberInput; miss: Record<string, number> } {
  const f = fitScreen(m, screen, team)
  return { m: { ...m, mode: 'screen', screenLocked: true, artifacts: { ...m.artifacts, real: f.real } }, miss: f.miss }
}
