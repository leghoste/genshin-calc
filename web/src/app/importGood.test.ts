import { describe, expect, it } from 'vitest'
import { parseGood } from './importGood'
import { computeTeamStats } from '../core/engine/aggregate'

const art = (slotKey: string, mainStatKey: string, subs: [string, number][]) => ({ setKey: 'CrimsonWitchOfFlames', slotKey, level: 20, rarity: 5, mainStatKey, location: 'HuTao', lock: true, substats: subs.map(([key, value]) => ({ key, value })) })
const good = {
  format: 'GOOD', version: 2, source: 'test',
  characters: [{ key: 'HuTao', level: 90, constellation: 1, ascension: 6, talent: { auto: 10, skill: 10, burst: 8 } }, { key: 'Somebody', level: 1, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } }],
  weapons: [{ key: 'StaffOfHoma', level: 90, ascension: 6, refinement: 1, location: 'HuTao', lock: true }],
  artifacts: [
    art('flower', 'hp', [['critRate_', 3.9], ['critDMG_', 7.8]]), art('plume', 'atk', [['critRate_', 3.1]]), art('sands', 'hp_', [['critDMG_', 14]]),
    art('goblet', 'pyro_dmg_', [['eleMas', 40]]), art('circlet', 'critDMG_', [['critRate_', 10.5]]),
  ],
}

describe('GOOD import', () => {
  it('reads level, talents, weapon, sets and the real artifact stats', () => {
    const { chars, skipped } = parseGood(JSON.stringify(good))
    expect(skipped).toEqual(['Somebody'])
    const m = chars[0].member
    expect(m).toMatchObject({ key: 'HuTao', level: 90, constellation: 1, talents: { auto: 10, skill: 10, burst: 8 }, weapon: { key: 'StaffOfHoma', refinement: 1 } })
    expect(m.artifacts.sets).toEqual({ CrimsonWitchOfFlames: 4 })
    expect(m.artifacts.real!.critRate_).toBeCloseTo(0.039 + 0.031 + 0.105, 6)
    expect(m.artifacts.real!.critDMG_).toBeCloseTo(0.078 + 0.14 + 0.622, 3)
    expect(m.artifacts.real!.hp).toBeCloseTo(4780, 0)
    const ts = computeTeamStats({ members: [m], active: 0, conds: {}, enemy: { level: 100, res: 0.1 } })
    // base 5% CRIT Rate + the artifacts' 17.5% (Homa's substat is CRIT DMG)
    expect(ts.total[0].critRate_).toBeCloseTo(0.05 + 0.175, 3)
  })
})
