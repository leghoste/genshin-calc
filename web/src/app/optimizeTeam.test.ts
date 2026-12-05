import { describe, expect, it } from 'vitest'
import { pickDisjoint } from './optimizeTeam'

describe('team distribution', () => {
  it('takes the best combination without a shared piece', () => {
    // member 0 wants piece a most, member 1 too; giving a to member 1 and b to member 0 adds more in total
    const opts = [
      [{ ids: [], gain: 0 }, { ids: ['a'], gain: 10 }, { ids: ['b'], gain: 9 }],
      [{ ids: [], gain: 0 }, { ids: ['a'], gain: 8 }, { ids: ['c'], gain: 1 }],
    ]
    expect(pickDisjoint(opts)).toEqual([2, 1])
  })
  it('keeps a member on its own build when that frees a better piece', () => {
    const opts = [
      [{ ids: ['x'], gain: 0 }, { ids: ['y'], gain: 2 }],
      [{ ids: [], gain: 0 }, { ids: ['x'], gain: 5 }],
    ]
    expect(pickDisjoint(opts)).toEqual([1, 1])
  })
})
