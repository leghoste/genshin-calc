// A hit's formula as steps (damage.ts HitParts): the Alchemy page shows them one by one, so they must give the same
// numbers as the engine's own damage functions, without a crit, with one and on average.
import { describe, expect, it } from 'vitest'
import { evalHit, evalHitParts, talentParts, transformativeHit, transformativeParts } from './damage'
import { getKit } from './registry'

describe('hit parts', () => {
  it('a talent hit by hand: 2000 ATK × 100%, +50% DMG, 50%/100% crit, Lv90 vs Lv100, 10% RES', () => {
    const p = talentParts({ atk: 2000, dmg_: 0.5, critRate_: 0.5, critDMG_: 1 }, 'pyro', 'skill', 2000, { level: 100, res: 0.1 }, 90)
    const plain = 2000 * 1.5 * (190 / 390) * 0.9
    expect(p.plain).toBeCloseTo(plain, 6)
    expect(p.crit).toBeCloseTo(plain * 2, 6)
    expect(p.avg).toBeCloseTo(plain * 1.5, 6)
  })

  it('Vaporize: a Pyro hit ×1.5 × (1 + 25/9·EM/(EM+1400)); crit rate above 100% counts as 100%', () => {
    const p = talentParts({ eleMas: 200, critRate_: 1.3, critDMG_: 1 }, 'pyro', 'normal', 1000, { level: 90, res: 0 }, 90, 'vaporize')
    const amp = 1.5 * (1 + (25 / 9) * 200 / 1600)
    expect(p.steps.find((s) => s.k === 'amp')!.v).toBeCloseTo(amp, 9)
    expect(p.plain).toBeCloseTo(1000 * 0.5 * amp, 6)
    expect(p.cr).toBe(1)
    expect(p.avg).toBeCloseTo(p.crit, 6)
  })

  it('every row of a few kits: the steps give the engine\'s own average', () => {
    const stats = { atk: 2100, hp: 30000, def: 900, eleMas: 150, critRate_: 0.6, critDMG_: 1.4, dmg_: 0.3 }
    for (const key of ['HuTao', 'Zhongli', 'Zibai', 'Nahida', 'Columbina']) {
      const kit = getKit(key)!
      for (const h of kit.hits) {
        const r = evalHit(h, stats, undefined, 10, { level: 100, res: 0.1 }, 90)
        const { parts } = evalHitParts(h, stats, undefined, 10, { level: 100, res: 0.1 }, 90)
        let v = parts.scaled
        for (const s of parts.steps) v = s.op === '+' ? v + s.v : v * s.v
        expect(v).toBeCloseTo(parts.plain, 6)
        expect(parts.avg).toBeCloseTo(r.avg, 6)
        expect(parts.crit).toBeCloseTo(parts.plain * (1 + parts.cd), 6)
      }
    }
  })

  it('transformative reactions: Overloaded at Lv90 with no EM is 2.75 × 1446.85 × 0.9', () => {
    const p = transformativeParts({}, 'overloaded', 90, { level: 100, res: 0.1 })
    expect(p.plain).toBeCloseTo(2.75 * 1446.853458 * 0.9, 2)
    expect(p.avg).toBe(p.plain)
    expect(transformativeHit({}, 'overloaded', 90, { level: 100, res: 0.1 })).toBe(p.avg)
  })
})
