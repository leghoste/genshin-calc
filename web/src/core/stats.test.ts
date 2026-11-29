import { describe, expect, it } from 'vitest'
import { charBaseStats, weaponBaseStats } from './stats'
import zibai from '../data/characters/Zibai.json'
import linnea from '../data/characters/Linnea.json'
import columbina from '../data/characters/Columbina.json'
import illuga from '../data/characters/Illuga.json'
import weapons from '../data/weapons.json'

// Lv90 base stats; the first three match reference/model.py exactly
describe('character base stats at Lv90', () => {
  it.each([
    ['Zibai', zibai, 'def', 957],
    ['Linnea', linnea, 'def', 907],
    ['Columbina', columbina, 'hp', 14695],
    ['Illuga', illuga, 'def', 814], // model.py uses 812, GO data gives 813.57
  ])('%s', (_n, c, stat, expected) => {
    expect(Math.round(charBaseStats(c, 90)[stat as string])).toBe(expected)
  })
})

describe('weapon base stats', () => {
  it('Dragon\'s Bane Lv90: 454 ATK, 221 EM', () => {
    const s = weaponBaseStats(weapons.DragonsBane, 90)
    expect(Math.round(s.atk)).toBe(454)
    expect(Math.round(s.eleMas)).toBe(221)
  })
})

describe('low-rarity weapons', () => {
  it("Beginner's Protector Lv90 keeps its last ascension bonus (gcsim: 217.46 ATK)", () => {
    expect(weaponBaseStats(weapons.BeginnersProtector, 90).atk).toBeCloseTo(217.46, 1)
  })
})

import lauma from '../data/characters/Lauma.json'
describe('flat base stats', () => {
  it('Lauma has 200 base EM + 115.2 from ascension (GO baseStats, gcsim 315.2, nanoka 200 + 115)', () => {
    expect(charBaseStats(lauma, 90).eleMas).toBeCloseTo(315.2, 6)
  })
})
