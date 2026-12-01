import { describe, expect, it } from 'vitest'
import { simulate } from '../engine/rotation'
import { rotationFromGcsim, TIMELINES } from './gcsim'
import { editRotation, parseScript, presetUnits } from './edit'
import { PRESETS } from './index'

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

// The site's presets are one pass of a looped run: hits of the previous pass's actions land at its start, and
// snapshotting hits carry buffs past their windows. Opening the editor must not change the damage.
describe('site presets: the unedited action list keeps the damage', () => {
  for (const p of PRESETS) {
    if (!p.edit) continue
    it(p.members.join(', '), () => {
      const rot = p.rotation(), ed = p.edit!(p.units!().map((_, i) => i)).rotation
      expect(ed.events.length).toBe(rot.events.length)
      expect(simulate(p.team(), ed).total / simulate(p.team(), rot).total).toBeCloseTo(1, 6)
    })
  }
})

// Moved off its aura, a hit loses its reaction: the auras of an edited list are worked out by engine/aura.ts
describe('edited actions and reactions', () => {
  const p = PRESETS.find((x) => ['RaidenShogun', 'Xingqiu', 'Xiangling', 'Bennett'].every((k) => x.members.includes(k)))!
  const rot = p.rotation(), units = p.units!()
  const xq = p.members.indexOf('Xingqiu')
  const vapes = (r: typeof rot) => r.events.filter((e) => 'hit' in e && e.reaction === 'vaporize').length
  it('national: the unedited list keeps every reaction and shows auras', () => {
    const ed = p.edit!(units.map((_, i) => i)).rotation
    expect(vapes(ed)).toBe(vapes(rot))
    expect(simulate(p.team(), ed).total).toBeCloseTo(simulate(p.team(), rot).total, 3)
    expect(ed.auras!.length).toBe(rot.auras!.length)
  })
  it('national without Xingqiu: no Hydro on the enemy, no Vaporize', () => {
    const ed = p.edit!(units.map((_, i) => i).filter((i) => units[i].member !== xq)).rotation
    expect(vapes(rot)).toBeGreaterThan(5)
    expect(ed.auras!.some((a) => a.element === 'hydro')).toBe(false)
    expect(vapes(ed)).toBe(0)
    expect(simulate(p.team(), ed).total).toBeLessThan(simulate(p.team(), rot).total * 0.9)
  })
})
