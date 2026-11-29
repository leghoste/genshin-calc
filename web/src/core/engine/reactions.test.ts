import { describe, expect, it } from 'vitest'
import { ampMulti, catalyzeAdd, REACTION_LVL_MULT } from './damage'

// GO libs/gi/wr/src/formula.ts: baseAmpBonus = 1 + 25/9 · EM/(EM+1400); baseAddBonus = 1 + 5 · EM/(EM+1200)
describe('amplifying and catalyze reactions', () => {
  it('reverse vaporize (Pyro on Hydro) is 1.5× with no EM', () => {
    expect(ampMulti({}, 'pyro', 'vaporize')).toBe(1.5)
  })
  it('forward melt with 200 EM: 2 × (1 + 25/9 · 200/1600)', () => {
    expect(ampMulti({ eleMas: 200 }, 'pyro', 'melt')).toBeCloseTo(2 * (1 + (25 / 9) * 0.125), 10)
  })
  it('wrong element gives no amplification', () => {
    expect(ampMulti({ eleMas: 500 }, 'cryo', 'vaporize')).toBe(1)
  })
  it('aggravate at Lv90 with 0 EM adds 1.15 × level multiplier', () => {
    expect(catalyzeAdd({}, 'electro', 'aggravate', 90)).toBeCloseTo(1.15 * REACTION_LVL_MULT[90], 6)
  })
  it('spread with 300 EM and 20% bonus', () => {
    expect(catalyzeAdd({ eleMas: 300, spread_dmg_: 0.2 }, 'dendro', 'spread', 90)).toBeCloseTo(1.25 * REACTION_LVL_MULT[90] * (1 + 5 * 300 / 1500 + 0.2), 6)
  })
})

import { transformativeHit } from './damage'
// Values from gcsim.app sample logs (b107b5d), Lv90 trigger, enemy RES 10%:
// swirl-hydro by Kazuha with 872.9 EM: flat 5088; overload by Xiangling with 401.4 EM: 14620;
// electro-charged by Xingqiu with 39.64 EM: 3794 (before RES)
describe('transformative reactions vs gcsim', () => {
  const enemy = { level: 100, res: 0.1 }
  it('swirl', () => expect(transformativeHit({ eleMas: 872.9 }, 'swirl', 90, enemy, 'hydro') / 0.9).toBeCloseTo(5088, -1))
  it('overload', () => expect(transformativeHit({ eleMas: 401.4 }, 'overloaded', 90, enemy) / 0.9).toBeCloseTo(14620, -1))
  it('electro-charged', () => expect(transformativeHit({ eleMas: 39.64 }, 'electrocharged', 90, enemy) / 0.9).toBeCloseTo(3794, -1))
})
