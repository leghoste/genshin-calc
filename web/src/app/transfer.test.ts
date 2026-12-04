import { describe, expect, it } from 'vitest'
import { applyImport, planImport, type Good } from '../core/library/good'
import { emptyLibrary } from '../core/library/types'
import { countsOf, mergeFile, readPayload, type TransferPayload } from './transfer'
import { planFromGood } from './ImportWizard'

const good: Good = {
  format: 'GOOD', version: 2,
  characters: [
    { key: 'HuTao', level: 90, ascension: 6, constellation: 1, talent: { auto: 10, skill: 10, burst: 9 } },
    { key: 'Xingqiu', level: 80, ascension: 5, constellation: 6, talent: { auto: 1, skill: 9, burst: 10 } },
  ],
  weapons: [{ key: 'StaffOfHoma', level: 90, ascension: 6, refinement: 1, location: 'HuTao' }],
  artifacts: [{ setKey: 'CrimsonWitchOfFlames', slotKey: 'flower', rarity: 5, level: 20, mainStatKey: 'hp', location: 'HuTao', substats: [{ key: 'critRate_', value: 10.5 }, { key: 'critDMG_', value: 21.8 }] }],
}

/** another device's data: its library (one character hidden as "not in the last import"), a named build, a team linked to it */
function other(): TransferPayload {
  const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), good, () => true))
  const hu = lib.chars.find((c) => c.key === 'HuTao')!
  lib.builds.push({ id: 'b-named', name: 'Vape', charId: hu.id, charKey: 'HuTao', weaponId: lib.weapons[0].id, arts: { flower: lib.arts[0].id }, rev: 1, updatedAt: 1 })
  lib.chars = lib.chars.map((c) => (c.key === 'Xingqiu' ? { ...c, gone: 5 } : c))
  return {
    format: 'nukvah-transfer', version: 1, at: 1, library: lib, artTags: [{ id: 't1', name: 'Abyss', color: '#ff8a5c' }], alchemyChars: [], settings: { slotDefault: 'mine' },
    teams: [{ id: 'team1', name: 'Vape', updatedAt: 2, team: { name: 'Vape', conds: {}, enemy: { level: 100, res: 0.1 }, members: [{ key: 'HuTao', buildId: 'b-named', buildRev: 1 } as never] } }],
  }
}

describe('transfer between devices', () => {
  it('reads only a transfer whose library items all have ids', () => {
    const p = other()
    expect(readPayload(JSON.parse(JSON.stringify(p))).library.chars).toHaveLength(2)
    expect(() => readPayload({ format: 'GOOD' })).toThrow()
    expect(() => readPayload({ ...p, version: 2 })).toThrow('version')
    expect(() => readPayload({ ...p, library: { ...p.library, arts: [{ setKey: 'x' }] } })).toThrow('format')
    // missing optional parts become empty
    const bare = readPayload({ format: 'nukvah-transfer', version: 1, library: { chars: [], weapons: [], arts: [], builds: [] } })
    expect(bare.teams).toEqual([])
    expect(bare.settings).toEqual({})
  })
  it('counts what is in the library, not what is hidden', () => {
    const p = other()
    expect(countsOf(p.library, 1, 1, 0)).toEqual({ chars: 1, weapons: 1, arts: 1, builds: 1, teams: 1, tags: 1, alchemy: 0 })
  })
  it('a merge goes through the import wizard: hidden items stay behind, named builds come along, teams lose their build links', () => {
    const p = other()
    const m = mergeFile(p)
    expect(m.good.characters!.map((c) => c.key)).toEqual(['HuTao'])
    expect(m.good.nukvah!.builds.map((b) => b.name)).toEqual(['Vape'])
    expect((m.teams[0] as { team: { members: Record<string, unknown>[] } }).team.members[0].buildId).toBeUndefined()
    // into a device that already has the same Hu Tao: nothing new for her, the build is offered
    const here = applyImport(emptyLibrary(), planImport(emptyLibrary(), good, () => true))
    const plan = planFromGood(here, m.good)
    expect(plan.chars.map((c) => c.kind)).toEqual(['same'])
    expect(plan.arts.map((c) => c.kind)).toEqual(['same'])
    expect(plan.builds.map((b) => b.accept)).toEqual([true])
  })
})
