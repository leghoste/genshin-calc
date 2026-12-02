// Shield and healing rows from the talent tables (support.ts), checked against gcsim's own tables at talent level 10
// (internal/characters/<char>/zz_<char>.dm.go, generated from the game's data) and its shield/heal rules.
import { describe, expect, it } from 'vitest'
import { getCharacter } from './registry'
import { crystallizeBase, crystallizeShield, healOf, shieldAbsorb, shieldOf, supportBase, supportRows } from './support'

const rows = (k: string) => supportRows(getCharacter(k))
const one = (k: string, label: RegExp) => {
  const r = rows(k).filter((x) => label.test(x.label.en))
  expect(r, `${k} ${label}`).toHaveLength(1)
  return r[0]
}

describe('shield and healing rows', () => {
  it('gcsim talent level 10 values: Zhongli, Bennett, Noelle, Diona, Thoma', () => {
    const z = one('Zhongli', /shield/i)
    expect(z.kind).toBe('shield')
    expect(z.flat![9]).toBeCloseTo(2711.5093, 3)
    expect(z.terms).toEqual([{ stat: 'hp', values: expect.any(Array) }])
    expect(z.terms[0].values[9]).toBeCloseTo(0.2304, 6)

    const b = one('Bennett', /regeneration/i)
    expect(b.kind).toBe('heal')
    expect(b.terms[0].stat).toBe('hp')
    expect(b.terms[0].values[9]).toBeCloseTo(0.108, 6)
    expect(b.flat![9]).toBeCloseTo(1270.2417, 3)

    const ns = one('Noelle', /absorption/i), nh = one('Noelle', /healing/i)
    expect([ns.kind, ns.terms[0].stat, nh.kind, nh.terms[0].stat]).toEqual(['shield', 'def', 'heal', 'def'])
    expect(ns.terms[0].values[9]).toBeCloseTo(2.88, 6)
    expect(ns.flat![9]).toBeCloseTo(1693.6555, 3)
    expect(nh.terms[0].values[9]).toBeCloseTo(0.38304, 6)
    expect(nh.flat![9]).toBeCloseTo(225.99677, 3)

    const d = one('Diona', /shield dmg absorption$/i)
    const hold = rows('Diona').find((r) => r.mult === 1.75)!
    expect(supportBase(hold, { hp: 20000 }, 10).base).toBeCloseTo((0.1296 * 20000 + 1524.29) * 1.75, 2)
    expect(d.terms[0].values[9]).toBeCloseTo(0.1296, 6)
    expect(d.flat![9]).toBeCloseTo(1524.29, 2)

    const t = rows('Thoma').filter((x) => x.talent === 'skill' && /^shield dmg absorption$/i.test(x.label.en))[0]
    expect(t.terms[0].values[9]).toBeCloseTo(0.1296, 6)
    expect(t.flat![9]).toBeCloseTo(1525.4523, 3)
  })

  it('rows that are not a shield or a heal of a stat are left out', () => {
    expect(rows('Skirk')).toEqual([]) // "Void Rift Absorption DMG Bonus"
    expect(rows('Clorinde')).toEqual([]) // healing in % of Bond of Life
    expect(rows('Lyney')).toEqual([]) // "%/Stack"
    expect(rows('Dori').map((r) => r.label.en)).toEqual(['Continuous Healing']) // not "Energy Regeneration"
    expect(rows('HuTao').every((r) => r.kind === 'heal')).toBe(true)
  })

  it('every shield and heal row has a stat or a flat part, and its own element', () => {
    for (const k of ['Baizhu', 'Beidou', 'Citlali', 'Ifa', 'Vodyanitsa', 'Xinyan', 'LanYan', 'Jean', 'Linnea']) {
      const rs = rows(k)
      expect(rs.length, k).toBeGreaterThan(0)
      for (const r of rs) {
        expect(r.terms.length + (r.flat ? 1 : 0), `${k} ${r.label.en}`).toBeGreaterThan(0)
        expect(r.element).toBe(getCharacter(k).element)
      }
    }
  })

  it('amounts: shield strength and absorption (gcsim ShieldStrength), healing bonus (gcsim CalcHealAmount)', () => {
    const z = one('Zhongli', /shield/i)
    const { base } = supportBase(z, { hp: 50000 }, 10)
    expect(base).toBeCloseTo(2711.5093 + 0.2304 * 50000, 2)
    const sh = shieldOf(base, { shield_: 0.2 }, 'geo')
    expect(sh.same).toBeCloseTo(base * 1.2 * 1.5, 6)
    expect(sh.other).toBeCloseTo(base * 1.2 * 1.5, 6)
    expect(shieldAbsorb('cryo')).toEqual({ same: 2.5, other: 1 })
    const h = healOf(1000, { heal_: 0.15, incHeal_: 0.2 })
    expect(h.amount).toBeCloseTo(1350, 9)
  })

  it('Crystallize: the game table (GO = gcsim) at Lv90, EM bonus added to Shield Strength', () => {
    expect(crystallizeBase(90)).toBeCloseTo(1851.0603, 4)
    const c = crystallizeShield({ eleMas: 200 }, 90)
    const em = (40 / 9) * 200 / 1600
    expect(c.emBonus).toBeCloseTo(em, 9)
    expect(c.same).toBeCloseTo(1851.0603 * (1 + em) * 2.5, 3)
  })
})
