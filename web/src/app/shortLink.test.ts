import { describe, expect, it } from 'vitest'
import { shortIdOf, shortUrl } from './shortLink'

describe('short team links', () => {
  it('reads the id of #p/<id> and nothing else', () => {
    expect(shortIdOf('#p/ygEEz26D')).toBe('ygEEz26D')
    expect(shortIdOf('#p/ygEEz26DaB')).toBe('ygEEz26DaB')
    expect(shortIdOf('#p/short')).toBeUndefined()
    expect(shortIdOf('#/library')).toBeUndefined()
    expect(shortIdOf('#N4IgbiBcCMA0IBsCGA7')).toBeUndefined()
  })
  it('builds the link on the site', () => {
    expect(shortUrl('ygEEz26D', 'https://leghoste.github.io/nukvah/')).toBe('https://leghoste.github.io/nukvah/#p/ygEEz26D')
  })
})
