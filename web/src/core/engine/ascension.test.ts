import { describe, expect, it } from 'vitest'
import { memberBase, teamBuffs } from './aggregate'
import { gcsimLevel } from '../gcsim/config'
import { defaultMember } from '../../app/state'
import type { MemberInput } from './types'

// Level 80 before its last ascension (the game's 80/80) and after it (80/90) are different characters: base stats,
// the ascension stat (and at 60, the A4 passive). They once computed the same, and gcsim always got lvl=80/90.
const at80 = (ascended?: boolean): MemberInput => ({ ...defaultMember('HuTao'), level: 80, ...(ascended === undefined ? {} : { ascended }) })

describe('ascension', () => {
  it('80/80 has lower base stats than 80/90; the default is ascended', () => {
    const before = memberBase(at80(false)), after = memberBase(at80(true)), dflt = memberBase(at80())
    expect(before.base.hp).toBeLessThan(after.base.hp)
    expect(before.flat.critDMG_).toBeLessThan(after.flat.critDMG_!)
    expect(dflt.base.hp).toBe(after.base.hp)
  })
  it('the A4 passive comes with the 4th ascension: 60/70 has it, 60/60 not (Albedo)', () => {
    const team = (ascended: boolean) => ({ members: [{ ...defaultMember('Albedo'), level: 60, ascended }], active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }) as never
    const has = (ascended: boolean) => teamBuffs(team(ascended)).some((b) => b.buff.id === 'a4')
    expect(has(true)).toBe(true)
    expect(has(false)).toBe(false)
  })
  it('gcsim gets level/max level', () => {
    expect(gcsimLevel({ level: 80 })).toBe('80/90')
    expect(gcsimLevel({ level: 80, ascended: false })).toBe('80/80')
    expect(gcsimLevel({ level: 70, ascended: true })).toBe('70/80')
    expect(gcsimLevel({ level: 85 })).toBe('85/90')
    expect(gcsimLevel({ level: 90 })).toBe('90/90')
  })
})
