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
