// Every weapon or set is its holder's own: two members with the same item never share its conditions.
import { describe, expect, it } from 'vitest'
import { gearTimed } from './gearMods'
import { defaultMember } from '../../app/state'
import type { Query } from '../presets/gcsim'

const team = (keys: string[], set: string) => ({ members: keys.map((k) => { const m = defaultMember(k); return { ...m, artifacts: { ...m.artifacts, sets: { [set]: 4 } } } }), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } })
const q = (hitter: number, mod: string, stats: Record<string, number>) => ({ hitter, hit: { mods: [mod], modStats: { [mod]: stats } } }) as unknown as Query

describe('gear from gcsim logs: duplicates stay with their holders', () => {
  it('Obsidian Codex on Chasca and Mavuika: a Mavuika hit turns on her copy only', () => {
    const t = team(['Chasca', 'Bennett', 'Furina', 'Mavuika'], 'ObsidianCodex')
    const out = gearTimed(t)(q(3, 'obsidiancodex-2pc', { 'dmg%': 0.15 }))
    expect(out['Mavuika.ObsidianCodex.2NightsoulBlessing']).toBe(true)
    expect(out['Chasca.ObsidianCodex.2NightsoulBlessing']).toBe(false)
  })
  it('the same item on the other holder: Chasca hit, Chasca copy', () => {
    const t = team(['Chasca', 'Bennett', 'Furina', 'Mavuika'], 'ObsidianCodex')
    const out = gearTimed(t)(q(0, 'obsidiancodex-2pc', { 'dmg%': 0.15 }))
    expect(out['Chasca.ObsidianCodex.2NightsoulBlessing']).toBe(true)
    expect(out['Mavuika.ObsidianCodex.2NightsoulBlessing']).toBe(false)
  })
})

import { computeTeamStats } from '../engine/aggregate'
describe('team buffs of the same set on two holders do not stack', () => {
  it('Noblesse Oblige 4pc on Bennett and Xiangling: +20% ATK once', () => {
    const t0 = team(['Xingqiu', 'Bennett', 'Xiangling', 'RaidenShogun'], 'NoblesseOblige')
    // (every holder's condition set: the others' default would turn it on)
    const atk = (conds: Record<string, boolean>) => { const ts = computeTeamStats({ ...t0, conds: { 'Xingqiu.NoblesseOblige.set4': false, 'RaidenShogun.NoblesseOblige.set4': false, ...conds } }); return ts.total[0].atk! }
    const none = atk({ 'Bennett.NoblesseOblige.set4': false, 'Xiangling.NoblesseOblige.set4': false })
    const one = atk({ 'Bennett.NoblesseOblige.set4': true, 'Xiangling.NoblesseOblige.set4': false })
    const both = atk({ 'Bennett.NoblesseOblige.set4': true, 'Xiangling.NoblesseOblige.set4': true })
    expect(one).toBeGreaterThan(none)
    expect(both).toBeCloseTo(one, 6)
  })
})
