// Characters gcsim has no implementation of: a team with one is never run in gcsim (another character in their place
// would deal its own kit's damage and give its own buffs), and their borrowed frames never answer for gcsim's keys.
import { describe, expect, it } from 'vitest'
import { charFromGcsim, gcsimChar, unsupported } from './config'
import { defaultMember } from '../../app/state'
import type { TeamCtx } from '../engine/types'

const team = (...keys: string[]): TeamCtx => ({ members: keys.map((k) => defaultMember(k)), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } })

describe('characters gcsim lacks', () => {
  it('Valeriy and Lohen are not in gcsim; Mitya is (our patch), Odette and Sucrose are', () => {
    expect(unsupported(team('Mitya', 'Odette', 'Valeriy', 'Sucrose'))).toEqual(['Valeriy'])
    expect(unsupported(team('Lohen', 'Odette', 'Valeriy', 'Sucrose'))).toEqual(['Lohen', 'Valeriy'])
    expect(unsupported(team('Odette', 'Sucrose', 'Keqing', 'YaeMiko'))).toEqual([])
  })
  it('a gcsim key names the character gcsim runs, not one that borrows its frames', () => {
    // (Valeriy's approximate frames come from Keqing: "keqing" is still Keqing; Mitya has his own key in our build)
    expect(gcsimChar('Valeriy')).toBeUndefined()
    expect(gcsimChar('Mitya')).toBe('mitya')
    expect(charFromGcsim('mitya')).toBe('Mitya')
    expect(charFromGcsim('yaemiko')).toBe('YaeMiko')
    expect(charFromGcsim('keqing')).toBe('Keqing')
  })
})
