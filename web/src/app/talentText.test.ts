import { describe, expect, it } from 'vitest'
import { rowText, type TalentRow } from './talentText'

// every character's talent tables draw at every talent level (Mona and Vesna once crashed the Atlas: rows whose
// value the game data lacks have values null)
const files = import.meta.glob('../data/characters/*.json', { eager: true, import: 'default' }) as Record<string, { talents: Record<string, { rows?: TalentRow[] } | undefined> }>

describe('talent tables', () => {
  it('every row of every character draws at levels 1-15', () => {
    let rows = 0
    for (const [f, c] of Object.entries(files)) {
      for (const tal of Object.values(c.talents)) for (const r of tal?.rows ?? []) for (let lv = 1; lv <= 15; lv++) {
        expect(() => rowText(r, lv), f).not.toThrow()
        rows++
      }
    }
    expect(rows).toBeGreaterThan(1000)
  })
  it('a row without values shows a dash', () => {
    expect(rowText({ label: { en: 'CD', ru: '' }, encoding: '{{4, fixed(fixed: 1)}}s', parts: [{ index: 4, format: 'fixed', values: null }] }, 10)).toBe('—s')
  })
})
