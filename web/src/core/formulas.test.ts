import { describe, expect, it } from 'vitest'
import { combineLunarContributions, critMult, defMult, lunarDirect, lunarReaction, resMult } from './formulas'

const enemy = { level: 100, res: 0.1 }

describe('multipliers', () => {
  it('DEF mult for lv90 vs lv100 is 190/390', () => {
    expect(defMult(90, enemy)).toBeCloseTo(190 / 390, 10)
  })
  it('negative RES is halved', () => {
    expect(resMult(-0.2)).toBeCloseTo(1.1, 10)
  })
  it('crit rate is capped at 100%', () => {
    expect(critMult(1.3, 1.5)).toBe(2.5)
  })
})

describe('lunar direct', () => {
  it('additive bonus is not multiplied by k, Base or EM bonus', () => {
    const base = {
      kind: 'crystallize' as const, mv: 1, stat: 1000, baseBonus: 0.14, lunarBonus: 0.4,
      em: 500, critRate: 0, critDmg: 0, elevation: 0, enemy,
    }
    const delta = lunarDirect({ ...base, flatDirect: 1000 }) - lunarDirect({ ...base, flatDirect: 0 })
    expect(delta).toBeCloseTo(1000 * 0.9, 6)
  })
})

describe('lunar reaction', () => {
  it('LCrys reaction uses 1.6 x level multiplier (GO + KQM), no crit, no bonuses', () => {
    const hit = lunarReaction({
      kind: 'crystallize', levelMult: 1446.853458, baseBonus: 0, lunarBonus: 0, em: 0, flatReaction: 0,
      critRate: 0, critDmg: 0, elevation: 0, enemy: { level: 100, res: 0 },
    })
    expect(hit).toBeCloseTo(1.6 * 1446.853458, 6)
  })
  it('contributors are weighted 0.6, 0.3, 0.05, 0.05 by size (gcsim)', () => {
    expect(combineLunarContributions([12, 120, 60, 24])).toBeCloseTo(0.6 * 120 + 0.3 * 60 + 0.05 * 24 + 0.05 * 12, 10)
  })
  it('a single contributor gives an effective 0.96 x level multiplier', () => {
    expect(combineLunarContributions([1.6 * 1446.853458])).toBeCloseTo(0.96 * 1446.853458, 6)
  })
})
