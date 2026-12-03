import { describe, expect, it } from 'vitest'
import { rollCounts, rollsOf } from './rolls'

describe('artifact rolls', () => {
  it('reads the counts a value can be', () => {
    expect(rollCounts(5, 'critRate_', 3.9)).toEqual([1])
    expect(rollCounts(5, 'critRate_', 7.8)).toEqual([2])
    expect(rollCounts(5, 'critDMG_', 21.8)).toEqual([3, 4])
    expect(rollCounts(5, 'eleMas', 23)).toEqual([1])
    expect(rollCounts(5, 'atk', 0)).toEqual([])
  })
  it('splits a +20 piece over its 8 or 9 rolls', () => {
    // 4 starting substats + 5 upgrades = 9 rolls
    const r = rollsOf({ rarity: 5, level: 20, substats: [{ key: 'critRate_', value: 10.5 }, { key: 'critDMG_', value: 21.8 }, { key: 'atk_', value: 5.8 }, { key: 'eleMas', value: 23 }] })
    expect(r?.n).toEqual([3, 3, 1, 1])
  })
  it('a +0 piece has one roll per substat', () => {
    const r = rollsOf({ rarity: 5, level: 0, substats: [{ key: 'critRate_', value: 3.1 }, { key: 'hp', value: 239 }, { key: 'def_', value: 5.8 }] })
    expect(r?.n).toEqual([1, 1, 1])
  })
  it('gives up on values no split explains', () => {
    expect(rollsOf({ rarity: 5, level: 0, substats: [{ key: 'critRate_', value: 30 }] })).toBeNull()
  })
})
