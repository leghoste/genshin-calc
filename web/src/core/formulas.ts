// Damage formulas. Each one must match Genshin Optimizer
// (libs/gi/wr/src/reaction/*.ts) on the same inputs; see formulas.test.ts.

export interface Enemy {
  level: number
  res: number // e.g. 0.1 for 10%
  defReduction?: number
  defIgnore?: number
}

export function resMult(res: number): number {
  if (res < 0) return 1 - res / 2
  if (res < 0.75) return 1 - res
  return 1 / (4 * res + 1)
}

export function defMult(charLevel: number, enemy: Enemy): number {
  const k = (1 - (enemy.defReduction ?? 0)) * (1 - (enemy.defIgnore ?? 0))
  return (charLevel + 100) / (charLevel + 100 + k * (enemy.level + 100))
}

/** Expected crit multiplier; crit rate is capped to [0, 1]. */
export function critMult(critRate: number, critDmg: number): number {
  const cr = Math.min(1, Math.max(0, critRate))
  return 1 + cr * critDmg
}

/** Bonus from EM for lunar reactions: 6·EM / (EM + 2000). */
export function lunarEmBonus(em: number): number {
  return (6 * em) / (em + 2000)
}

export type LunarKind = 'charged' | 'bloom' | 'crystallize'
export const LUNAR_DIRECT_K: Record<LunarKind, number> = { charged: 3, bloom: 1, crystallize: 1.6 }

export interface LunarDirectInput {
  kind: LunarKind
  mv: number // talent multiplier, 4.8008 for 480.08%
  stat: number // scaling stat value
  baseBonus: number // sum of Base DMG Bonus
  lunarBonus: number // "lunar DMG" bonuses, same bracket as EM bonus
  em: number
  flatDirect: number // additive bonus: only crit, elevation and RES apply
  critRate: number
  critDmg: number
  elevation: number // e.g. 0.15
  enemy: Enemy
}

/**
 * Direct lunar damage, as in GO libs/gi/wr/src/reaction/special.ts (specialReactionDmgNode):
 * (k·MV·stat·(1 + 6EM/(EM+2000) + lunar_dmg_)·(1 + baseDmg_) + dmgInc) · crit · (1 + specialDmg_) · RES.
 * Enemy DEF is effectively ignored (GO transDef ≈ 1); ordinary DMG% does not apply.
 */
export function lunarDirect(i: LunarDirectInput): number {
  const scaled =
    LUNAR_DIRECT_K[i.kind] * i.mv * i.stat * (1 + i.baseBonus) * (1 + lunarEmBonus(i.em) + i.lunarBonus)
  return (scaled + i.flatDirect) * critMult(i.critRate, i.critDmg) * (1 + i.elevation) * resMult(i.enemy.res)
}

export interface TalentHitInput {
  mv: number
  stat: number
  flat: number
  dmgBonus: number
  critRate: number
  critDmg: number
  charLevel: number
  enemy: Enemy
}

export function talentHit(i: TalentHitInput): number {
  return (
    (i.mv * i.stat + i.flat) *
    (1 + i.dmgBonus) *
    critMult(i.critRate, i.critDmg) *
    defMult(i.charLevel, i.enemy) *
    resMult(i.enemy.res)
  )
}

/** Level multiplier for transformative/lunar reactions at character level 90. */
export const REACTION_LVL_MULT_90 = 1446.853458
// GO keymap StatConstants.transformativeReactions; KQM: "both Reaction and Direct LCrys DMG
// have multipliers of 1.6". Lunar-Bloom has no reaction hit of its own.
export const LUNAR_REACTION_MULT: Record<LunarKind, number> = { charged: 3, bloom: 0, crystallize: 1.6 }

export interface LunarReactionInput {
  kind: LunarKind
  levelMult: number
  baseBonus: number
  lunarBonus: number
  em: number
  flatReaction: number // reaction-only additive bonus (e.g. Linnea C1)
  critRate: number
  critDmg: number
  elevation: number
  enemy: Enemy
}

/** One character's lunar reaction hit, GO special.ts with base = 'reaction'. */
export function lunarReaction(i: LunarReactionInput): number {
  const scaled = LUNAR_REACTION_MULT[i.kind] * i.levelMult * (1 + lunarEmBonus(i.em) + i.lunarBonus) * (1 + i.baseBonus)
  return (scaled + i.flatReaction) * critMult(i.critRate, i.critDmg) * (1 + i.elevation) * resMult(i.enemy.res)
}

/**
 * Several party members contribute to one lunar reaction hit. Each contribution is computed with that
 * member's own stats and crit, sorted high to low and weighted 0.6 / 0.3 / 0.05 / 0.05
 * (gcsim pkg/reactable/lunarcrystallize.go, lunarcharged.go). Relative weights 1 : 1/2 : 1/12 match
 * the KQM text; the 0.6 on the top contributor is why an effective 1.6 × 0.6 = 0.96 shows up in guides.
 */
export function combineLunarContributions(hits: number[]): number {
  const w = [0.6, 0.3, 0.05, 0.05]
  return [...hits].sort((a, b) => b - a).reduce((acc, h, i) => acc + h * (w[i] ?? 0), 0)
}
