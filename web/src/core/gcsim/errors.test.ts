import { expect, it } from 'vitest'
import { gcsimErrorText } from './errors'
it('explains gcsim errors', () => {
  expect(gcsimErrorText('ln13: expecting actions for character bennett, got fly', 'ru')).toMatch(/У bennett нет действия «fly»/)
  expect(gcsimErrorText('\tactive char raidenshogun not found in team', 'en')).toBe('raidenshogun is not in the team')
  expect(gcsimErrorText('bennett: need to use attack right before charge', 'ru')).toMatch(/перед заряженной/)
  expect(gcsimErrorText('error encountered on ganyu executing charge: ganyu: action charge not implemented', 'ru')).toMatch(/нет действия «заряженная атака».*прицел/)
  expect(gcsimErrorText('error encountered on diluc executing charge: diluc: action charge not implemented', 'ru')).not.toMatch(/прицел/)
  expect(gcsimErrorText('error encountered on albedo executing high_plunge: high_plunge can only be used while airborne', 'en')).toMatch(/in the air/)
  expect(gcsimErrorText('something new', 'ru')).toBe('something new')
})

import { TIMELINES, rotationFromGcsim } from '../presets/gcsim'
import { simulate } from '../engine/rotation'
it('a gcsim hit with no kit row stays in the rotation with gcsim’s damage', () => {
  const tl = TIMELINES.national
  const fx = { ...tl.fixture, hits: [...tl.fixture.hits, { f: 100, c: 0, a: 0, e: 15, mv: 12.3456, avg: 4321, amp: '', abil: 'No Such Ability' }] }
  const base = rotationFromGcsim(tl), r = rotationFromGcsim({ ...tl, fixture: fx })
  expect(r.unmatched).toHaveLength(base.unmatched.length + 1)
  const team = tl.team()
  expect(simulate(team, r.rotation).total - simulate(team, base.rotation).total).toBeCloseTo(4321, 3)
})
