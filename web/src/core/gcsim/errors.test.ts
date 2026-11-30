import { expect, it } from 'vitest'
import { gcsimErrorText } from './errors'
it('explains gcsim errors', () => {
  expect(gcsimErrorText('ln13: expecting actions for character bennett, got fly', 'ru')).toMatch(/У bennett нет действия «fly»/)
  expect(gcsimErrorText('\tactive char raidenshogun not found in team', 'en')).toBe('raidenshogun is not in the team')
  expect(gcsimErrorText('bennett: need to use attack right before charge', 'ru')).toMatch(/перед заряженной/)
  expect(gcsimErrorText('something new', 'ru')).toBe('something new')
})
