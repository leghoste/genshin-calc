import { describe, expect, it } from 'vitest'
import { GO_EXPORT, goToGood } from './go'
import { emptyLibrary } from './types'
import { applyImport, planImport } from './good'

// what GO's page keeps after importing a small GOOD file (read on frzyc.github.io, 3 Dec 2026)
const STORE: Record<string, string> = {
  dbIndex: '1', db_ver: '26', dbMeta: '{"name":"Database 1","lastEdit":0,"gender":"F"}', display_weapon: '{"sortType":"level"}',
  artifact_0: '{"setKey":"CrimsonWitchOfFlames","rarity":5,"level":20,"slotKey":"flower","mainStatKey":"hp","substats":[{"key":"critRate_","value":10.5},{"key":"critDMG_","value":21.8},{"key":"atk_","value":5.8},{"key":"eleMas","value":23}],"location":"HuTao","lock":true,"unactivatedSubstats":[]}',
  artifact_1: '{"setKey":"ViridescentVenerer","rarity":5,"level":16,"slotKey":"plume","mainStatKey":"atk","substats":[{"key":"critRate_","value":7},{"key":"enerRech_","value":11},{"key":"hp","value":508},{"key":"","value":0}],"location":"","lock":false,"unactivatedSubstats":[]}',
  char_HuTao: '{"key":"HuTao","level":90,"ascension":6,"talent":{"auto":10,"skill":10,"burst":9},"constellation":1}',
  char_TravelerAnemo: '{"key":"TravelerAnemo","level":80,"ascension":5,"talent":{"auto":1,"skill":6,"burst":6},"constellation":6}',
  char_TravelerGeo: '{"key":"TravelerGeo","level":70,"ascension":4,"talent":{"auto":1,"skill":1,"burst":1},"constellation":6}',
  weapon_0: '{"key":"StaffOfHoma","level":90,"ascension":6,"refinement":1,"location":"HuTao","lock":true}',
  weapon_1: '{"key":"FavoniusSword","level":80,"ascension":5,"refinement":3,"location":"Traveler","lock":false}',
}

describe('Genshin Optimizer import', () => {
  it("reads GO's storage as a GOOD file: one Traveler, empty substat lines dropped", () => {
    const g = goToGood(STORE)
    expect(g.characters!.map((c) => c.key).sort()).toEqual(['HuTao', 'Traveler'])
    expect(g.characters!.find((c) => c.key === 'Traveler')).toMatchObject({ element: 'Anemo', level: 80 })
    expect(g.weapons).toHaveLength(2)
    expect(g.artifacts![1].substats).toHaveLength(3)
  })
  it('goes into the library with its builds', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), goToGood(STORE), () => true))
    expect(lib.chars).toHaveLength(2)
    const trav = lib.builds.find((b) => b.charKey === 'TravelerAnemo')!
    expect(lib.weapons.find((w) => w.id === trav.weaponId)!.key).toBe('FavoniusSword')
    expect(lib.builds.find((b) => b.charKey === 'HuTao')!.arts.flower).toBeDefined()
  })
  it("GO's joke gear, not in the game, is left out and named", async () => {
    const { planFromText } = await import('../../app/ImportWizard')
    const g = goToGood({ ...STORE, weapon_2: '{"key":"NotAWeaponJoke","level":90,"ascension":6,"refinement":5,"location":"HuTao","lock":false}',
      artifact_2: '{"setKey":"NotASetJoke","rarity":5,"level":20,"slotKey":"sands","mainStatKey":"atk_","substats":[],"location":"HuTao","lock":false}' })
    const plan = planFromText(emptyLibrary(), JSON.stringify(g))
    expect(plan.skipped).toEqual(expect.arrayContaining(['NotAWeaponJoke', 'NotASetJoke']))
    expect(plan.weapons).toHaveLength(2)
    expect(plan.arts).toHaveLength(2)
    const lib = applyImport(emptyLibrary(), plan)
    expect(lib.weapons.find((w) => w.id === lib.builds.find((b) => b.charKey === 'HuTao')!.weaponId)!.key).toBe('StaffOfHoma')
  })
  it('the bookmarklet is valid JavaScript with the reader inside', () => {
    expect(GO_EXPORT.startsWith('javascript:')).toBe(true)
    expect(() => new Function(GO_EXPORT.slice('javascript:'.length))).not.toThrow()
    // the reader works on its own, as the bookmarklet holds it
    const G = new Function(`return (${goToGood.toString()})`)() as typeof goToGood
    expect(G(STORE).artifacts).toHaveLength(2)
  })
})
