import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import { simulate } from './rotation'
import { gcsimConfig } from '../gcsim/config'

// An enemy immune to an element takes no damage of it (spec: deferred "immune" element).
describe('immune enemy', () => {
  it('immune to every element: nothing; immune to one: less, never more', () => {
    const all = ['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro', 'physical'] as const
    for (const p of PRESETS.slice(0, 6)) {
      const team = p.team(), rot = p.rotation()
      const base = simulate(team, rot).total
      expect(simulate({ ...team, enemy: { ...team.enemy, immune: [...all] } }, rot).total, p.id).toBe(0)
      const one = all.map((e) => simulate({ ...team, enemy: { ...team.enemy, immune: [e] } }, rot).total)
      for (const v of one) expect(v).toBeLessThanOrEqual(base + 1e-6)
      expect(Math.min(...one)).toBeLessThan(base)
    }
  }, 120_000)
  it('gcsim gets a huge RES for the immune element', () => {
    const p = PRESETS[0]
    const team = p.team()
    const cfg = gcsimConfig({ ...team, enemy: { ...team.enemy, immune: ['pyro'] } } as never, '')
    expect(cfg).toMatch(/pyro=1000/)
  })
})
