import { describe, expect, it } from 'vitest'
import { simulate } from '../engine/rotation'
import { rotationFromGcsim, TIMELINES } from './gcsim'
import { editRotation, parseScript, presetUnits } from './edit'

describe('editing preset actions', () => {
  for (const [name, tl] of Object.entries(TIMELINES)) {
    it(`${name}: the unedited action list rebuilds the same rotation`, () => {
      const rot = rotationFromGcsim(tl).rotation
      const units = presetUnits(tl)
      expect(units.length).toBe(parseScript(tl.script, tl.team().members.map((m) => m.key)).length)
      for (let i = 1; i < units.length; i++) expect(units[i].f).toBeGreaterThanOrEqual(units[i - 1].f)
      const order = units.map((_, i) => i)
      const ed = editRotation(tl, rot, {}, units, order)
      if (JSON.stringify(ed.starts) !== JSON.stringify(units.map((u) => u.f))) console.log(name, JSON.stringify(units.map((u) => [u.member, u.a, u.f])), JSON.stringify(ed.starts))
      expect(ed.starts).toEqual(units.map((u) => u.f))
      const team = tl.team()
      expect(simulate(team, ed.rotation).total).toBeCloseTo(simulate(team, rot).total, 3)
      // every event belongs to some action
      expect(ed.rotation.events.length).toBe(rot.events.length)
    })
  }
})

// gcsim (b107b5d, 20 seeds, duration 25, the national preset's config) on edited scripts: Raiden's last
// "attack:2, charge" repeated or dropped. Totals of all damage events.
describe('edited actions against gcsim', () => {
  const tl = TIMELINES.national
  const rot = rotationFromGcsim(tl).rotation
  const units = presetUnits(tl)
  const n = units.length
  const orig = units.map((_, i) => i)
  const cases: [string, number[], number][] = [['extra N2 C', [...orig, n - 2, n - 1], 390190], ['without the last N2 C', orig.slice(0, n - 2), 374923]]
  for (const [name, order, gcsim] of cases)
    it(`national, ${name}: within 0.5% of gcsim`, () => {
      const r = simulate(tl.team(), editRotation(tl, rot, {}, units, order).rotation)
      expect(Math.abs(r.total / gcsim - 1)).toBeLessThan(0.005)
    })
})
