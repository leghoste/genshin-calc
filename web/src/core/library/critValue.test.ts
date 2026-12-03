import { describe, expect, it } from 'vitest'
import { critValue } from './build'
import type { LibArt } from './types'

const art = (slotKey: LibArt['slotKey'], mainStatKey: string, subs: [string, number][], level = 20, rarity = 5): LibArt =>
  ({ id: 'a', src: 'manual', updatedAt: 0, setKey: 'GladiatorsFinale', slotKey, rarity, level, mainStatKey, substats: subs.map(([key, value]) => ({ key, value })) })

describe('Crit Value of a piece', () => {
  it('counts crit substats as 2 × CRIT Rate + CRIT DMG', () => {
    expect(critValue(art('flower', 'hp', [['critRate_', 3.9], ['critDMG_', 7.8], ['atk_', 5.8]]))).toBeCloseTo(15.6, 6)
  })
  it('counts a crit circlet main stat too: both give 62.2 on a 5-star +20', () => {
    expect(critValue(art('circlet', 'critDMG_', [['critRate_', 10.5]]))).toBeCloseTo(21 + 62.2, 6)
    expect(critValue(art('circlet', 'critRate_', [['critDMG_', 14]]))).toBeCloseTo(14 + 62.2, 6)
  })
  it('takes the main stat at the piece level and rarity', () => {
    // 4-star +16 CRIT Rate circlet: 23.2%
    expect(critValue(art('circlet', 'critRate_', [], 16, 4))).toBeCloseTo(46.4, 6)
  })
})
