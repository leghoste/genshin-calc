import { describe, expect, it } from 'vitest'
import { applyImport, dropGone, planImport, readGood, toGood, upgradeOf, type Good } from './good'
import { buildToMember } from './build'
import { emptyLibrary, type LibArt } from './types'
import { parseGood } from '../../app/importGood'
import { defaultMember } from '../../app/state'

const known = (k: string) => k !== 'NotACharacter'
const art = (slotKey: string, mainStatKey: string, level: number, substats: [string, number][], location = 'HuTao') =>
  ({ setKey: 'CrimsonWitchOfFlames', slotKey, rarity: 5, level, mainStatKey, location, substats: substats.map(([key, value]) => ({ key, value })) })
const file = (lvl = 20, cr = 10.5): Good => ({
  format: 'GOOD', version: 2,
  characters: [
    { key: 'HuTao', level: 90, ascension: 6, constellation: 1, talent: { auto: 10, skill: 10, burst: 9 } },
    { key: 'Traveler', element: 'Geo', level: 80, ascension: 5, constellation: 6, talent: { auto: 1, skill: 6, burst: 6 } },
    { key: 'NotACharacter', level: 1, constellation: 0, talent: { auto: 1, skill: 1, burst: 1 } },
  ],
  weapons: [{ key: 'StaffOfHoma', level: 90, ascension: 6, refinement: 1, location: 'HuTao' }],
  artifacts: [
    art('flower', 'hp', lvl, [['critRate_', cr], ['critDMG_', 21.8], ['atk_', 5.8], ['eleMas', 23]]),
    art('plume', 'atk', 20, [['critRate_', 7.0], ['critDMG_', 14.0], ['hp_', 9.9], ['eleMas', 40]]),
    art('sands', 'hp_', 20, [['critRate_', 3.5], ['critDMG_', 28.0], ['atk', 18], ['enerRech_', 5.2]]),
    art('goblet', 'pyro_dmg_', 20, [['critRate_', 6.6], ['critDMG_', 13.2], ['hp', 508], ['eleMas', 19]]),
    art('circlet', 'critDMG_', 20, [['critRate_', 10.1], ['hp_', 14.6], ['atk', 33], ['eleMas', 16]]),
  ],
})

describe('Allogenes library', () => {
  it('a first import adds everything and an "As in the game" build per character', () => {
    const plan = planImport(emptyLibrary(), readGood(JSON.stringify(file())), known)
    expect(plan.skipped).toEqual(['NotACharacter'])
    expect(plan.arts.every((a) => a.kind === 'new')).toBe(true)
    const lib = applyImport(emptyLibrary(), plan)
    expect(lib.chars).toHaveLength(2)
    expect(lib.arts).toHaveLength(5)
    const b = lib.builds.find((x) => x.charKey === 'HuTao')!
    expect(b.ingame).toBe(true)
    expect(Object.keys(b.arts)).toHaveLength(5)
    expect(lib.builds.find((x) => x.charKey === 'TravelerGeo')).toBeDefined()
  })
  it('a build gives the same slot as the old direct import', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), file(), known))
    const b = lib.builds.find((x) => x.charKey === 'HuTao')!
    const s = buildToMember(b, lib, defaultMember('HuTao').weapon)!
    const old = parseGood(JSON.stringify(file())).chars.find((c) => c.member.key === 'HuTao')!.member
    expect(s.missing).toEqual([])
    expect(s.member.weapon.key).toBe('StaffOfHoma')
    expect(s.member.artifacts.sets).toEqual(old.artifacts.sets)
    for (const [k, v] of Object.entries(old.artifacts.real!)) expect(s.member.artifacts.real![k], k).toBeCloseTo(v!, 6)
  })
  it('a re-import: unchanged items are the same, a levelled artifact is an upgrade of its old self (same id)', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), file(16, 7.0), known))
    const flowerId = lib.arts.find((a) => a.slotKey === 'flower')!.id
    const plan = planImport(lib, file(20, 10.5), known)
    expect(plan.arts.filter((a) => a.kind === 'same')).toHaveLength(4)
    const up = plan.arts.find((a) => a.kind === 'upgrade')!
    expect(up.old!.id).toBe(flowerId)
    const next = applyImport(lib, plan)
    expect(next.arts).toHaveLength(5)
    expect(next.arts.find((a) => a.id === flowerId)!.level).toBe(20)
    // the build still points at the flower, now levelled
    expect(next.builds.find((b) => b.charKey === 'HuTao')!.arts.flower).toBe(flowerId)
  })
  it('an upgrade must fit the rolls: +3.5% CRIT Rate in one roll, not +10%', () => {
    const old: LibArt = { id: 'a', setKey: 'CrimsonWitchOfFlames', slotKey: 'flower', rarity: 5, level: 16, mainStatKey: 'hp', substats: [{ key: 'critRate_', value: 7 }], src: 'good', updatedAt: 0 }
    expect(upgradeOf(old, art('flower', 'hp', 20, [['critRate_', 10.5]]))).toBe(true)
    expect(upgradeOf(old, art('flower', 'hp', 20, [['critRate_', 17]]))).toBe(false)
    expect(upgradeOf(old, art('flower', 'hp', 16, [['critRate_', 10.5]]))).toBe(false)
  })
  it('items missing from a file are marked gone, never deleted, until the player removes them', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), file(), known))
    const less = file(); less.artifacts = less.artifacts!.slice(1)
    const next = applyImport(lib, planImport(lib, less, known))
    expect(next.arts).toHaveLength(5)
    expect(next.arts.filter((a) => a.gone)).toHaveLength(1)
    const dropped = dropGone(next)
    expect(dropped.arts).toHaveLength(4)
    expect(dropped.builds.find((b) => b.charKey === 'HuTao')!.arts.flower).toBeUndefined()
  })
  it('export and import again: nothing new, nothing changed', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), file(), known))
    const g = toGood(lib)
    const plan = planImport(lib, readGood(JSON.stringify(g)), known)
    expect([...plan.chars, ...plan.weapons, ...plan.arts].every((x) => x.kind === 'same')).toBe(true)
    expect(plan.ingame.every((x) => !x.changed)).toBe(true)
    expect(plan.gone).toEqual([])
  })
})
