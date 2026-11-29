import { describe, expect, it } from 'vitest'
import { getCharacter, getKit } from '../engine/registry'
import { genericKit } from './generic'
import index from '../../data/characterIndex.json'
import Chiori from '../../data/characters/Chiori.json'
import Dehya from '../../data/characters/Dehya.json'
import Clorinde from '../../data/characters/Clorinde.json'
import type { CharacterData } from '../engine/registry'

const val = (c: unknown, id: string, stats: Record<string, number>) => {
  const h = genericKit(c as CharacterData).hits.find((x) => x.id === id)!
  return (h.kind as { scaling: (a: { stats: Record<string, number>; talentLevel: number }) => number }).scaling({ stats, talentLevel: 10 })
}

describe('generic kits', () => {
  it('every live character has at least one damage hit', () => {
    // Traveler's talents depend on the chosen element and are not imported yet
    const empty = index.filter((c) => c.key !== 'Traveler' && !getKit(c.key)?.hits.length).map((c) => c.key)
    expect(empty).toEqual([])
  })
  it('Furina: Salon members scale on HP, Hydro, skill', () => {
    const k = genericKit(getCharacter('Furina'))
    const usher = k.hits.find((h) => h.label.en === 'Gentilhomme Usher DMG')!
    expect(usher.element).toBe('hydro')
    expect(usher.move).toBe('skill')
    const v = (usher.kind as { scaling: (c: object) => number }).scaling({ stats: { hp: 1000, atk: 0 }, talentLevel: 10 })
    const row = (getCharacter('Furina').talents.skill.rows as { label: { en: string }; parts: { values: number[] }[] }[]).find((r) => r.label.en === 'Gentilhomme Usher DMG')!
    expect(v).toBeCloseTo(row.parts[0].values[9] * 1000, 6)
  })
  it('generic kits read C3/C5 boosts from GO sheets', () => {
    expect(genericKit(getCharacter('Furina')).c3).toBe('burst')
    expect(getKit('Varesa')!.c5).toBe('auto')
  })
  it("split-scaling rows use each part's own stat", () => {
    const d = Chiori.skillParam.skill
    expect(val(Chiori, 'skill0', { atk: 1000, def: 2000 })).toBeCloseTo(d[0][9] * 1000 + d[1][9] * 2000)
    const e = Dehya.skillParam.burst
    expect(val(Dehya, 'burst0', { atk: 1000, hp: 30000 })).toBeCloseTo(e[0][9] * 1000 + e[1][9] * 30000)
  })
  it('encodings with shifted param indices are remapped (Clorinde N5 = GO auto[7])', () => {
    expect(val(Clorinde, 'auto4', { atk: 1000 })).toBeCloseTo(Clorinde.skillParam.auto[7][9] * 1000)
  })
  it('no damage row reads a stamina/out-of-range value', () => {
    const bad: string[] = []
    for (const c of index) {
      const k = getKit(c.key)
      for (const h of k?.hits ?? []) {
        if (typeof (h.kind as { scaling?: unknown }).scaling !== 'function') continue
        const v = (h.kind as { scaling: (a: object) => number }).scaling({ stats: { atk: 1, hp: 1, def: 1, eleMas: 1 }, talentLevel: 10 })
        if (!Number.isFinite(v)) bad.push(`${c.key}.${h.id}`)
      }
    }
    expect(bad).toEqual([])
  })
})
