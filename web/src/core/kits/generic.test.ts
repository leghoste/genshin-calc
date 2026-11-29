import { describe, expect, it } from 'vitest'
import { getCharacter, getKit } from '../engine/registry'
import { genericKit } from './generic'
import index from '../../data/characterIndex.json'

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
})
