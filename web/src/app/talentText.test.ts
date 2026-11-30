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
  it("every part has values, and they are the game's (Yatta raw params, tools/data-audit)", () => {
    const empty: string[] = []
    for (const [f, c] of Object.entries(files)) for (const tal of Object.values(c.talents)) for (const r of tal?.rows ?? []) if (r.parts.some((p) => !p.values?.length)) empty.push(`${f} ${r.label.en}`)
    expect(empty).toEqual([])
    const row = (key: string, t: string, label: string) => files[`../data/characters/${key}.json`].talents[t]!.rows!.find((r) => r.label.en === label)!
    expect(rowText(row('Fischl', 'skill', 'CD'), 10)).toBe('25s')
    expect(rowText(row('Fischl', 'skill', "Oz's Duration"), 10)).toBe('10s')
    expect(rowText(row('Lyney', 'skill', 'CD'), 10)).toBe('15s')
    expect(rowText(row('Mona', 'skill', 'CD'), 10)).toBe('12s')
    // the flat part of a heal (a bare {{2}}) is shown, and parts follow the encoding by order (Clorinde's are shifted)
    expect(rowText(row('Bennett', 'burst', 'Continuous Regeneration Per Sec'), 1)).toBe('6% Max HP+577.34')
    expect(rowText(row('Clorinde', 'auto', '5-Hit DMG'), 1)).not.toContain('—')
  })
})
