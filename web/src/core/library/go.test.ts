import { describe, expect, it } from 'vitest'
import { fromGo, GO_EXPORT, goToGood } from './go'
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
  // GO's builds and teams as its storage keeps them (fields from GO's source, DataManagers/Build, TeamCharacter, Team)
  const MORE: Record<string, string> = {
    ...STORE,
    artifact_2: '{"setKey":"CrimsonWitchOfFlames","rarity":5,"level":20,"slotKey":"goblet","mainStatKey":"pyro_dmg","substats":[{"key":"critDMG_","value":14}],"location":"","lock":false}',
    weapon_2: '{"key":"DragonsBane","level":90,"ascension":6,"refinement":5,"location":"","lock":false}',
    build_0: '{"name":"Vape","description":"melt? no","characterKey":"HuTao","weaponId":"weapon_2","artifactIds":{"flower":"artifact_0","goblet":"artifact_2"}}',
    build_1: '{"name":"Vape","characterKey":"HuTao","weaponId":"weapon_0","artifactIds":{}}',
    build_2: '{"name":"Geo","characterKey":"TravelerGeo","artifactIds":{}}',
    buildTc_0: '{"name":"TC","characterKey":"HuTao"}',
    teamchar_0: '{"key":"HuTao","name":"x"}',
    teamchar_1: '{"key":"TravelerAnemo","name":"y"}',
    team_0: '{"name":"Hu Tao vape","lastEdit":5,"loadoutData":[{"teamCharId":"teamchar_0","buildType":"real","buildId":"build_0"},{"teamCharId":"teamchar_1","buildType":"equipped","buildId":""},null,null]}',
    team_1: '{"name":"Team Name 2","lastEdit":7,"loadoutData":[{"teamCharId":"teamchar_0","buildType":"tc","buildTcId":"buildTc_0"},null,null,null]}',
  }
  it("GO's builds become library builds and its teams saved teams on them", async () => {
    const { planFromText } = await import('../../app/ImportWizard')
    const { teamsFromGo } = await import('../../app/savedTeams')
    const plan = planFromText(emptyLibrary(), JSON.stringify(goToGood(MORE)))
    // the Geo Traveler's build has no character here (the library keeps the Anemo one, the higher level)
    expect(plan.builds.map((b) => b.name)).toEqual(['Vape', 'Vape (2)'])
    const lib = applyImport(emptyLibrary(), plan)
    const vape = lib.builds.find((b) => b.name === 'Vape')!
    expect(vape.note).toBe('melt? no')
    expect(lib.weapons.find((w) => w.id === vape.weaponId)!.key).toBe('DragonsBane')
    expect(lib.arts.find((a) => a.id === vape.arts.goblet)!.mainStatKey).toBe('pyro_dmg')
    expect(lib.builds.find((b) => b.name === 'Vape (2)')!.arts).toEqual({})
    const teams = teamsFromGo(lib, plan.goTeams!, 'en')
    expect(teams.map((x) => x.name)).toEqual(['Hu Tao vape', 'Hu Tao'])
    const [a, b] = teams
    expect(a.team.members.map((m) => m.key)).toEqual(['HuTao', 'TravelerAnemo'])
    expect(a.team.members[0].buildId).toBe(vape.id)
    expect(a.team.members[0].weapon.key).toBe('DragonsBane')
    expect(a.team.members[1].buildId).toBe(lib.builds.find((x) => x.ingame && x.charKey === 'TravelerAnemo')!.id)
    // a theorycraft build has no pieces: the member wears what the character wears
    expect(b.team.members[0].weapon.key).toBe('StaffOfHoma')
    expect(b.updatedAt).toBe(7)
  })
  it("GO's own file (Database > Download) reads the same", () => {
    const g = goToGood(MORE)
    // the file keeps one character per Traveler element, as GO does
    const file = { ...g, characters: [...g.characters!.filter((c) => c.key !== 'Traveler'), { key: 'TravelerAnemo', level: 80, ascension: 5, constellation: 6, talent: { auto: 1, skill: 6, burst: 6 } }, { key: 'TravelerGeo', level: 70, ascension: 4, constellation: 6, talent: { auto: 1, skill: 1, burst: 1 } }] }
    const h = fromGo(file)
    expect(h.characters!.filter((c) => /Traveler/.test(c.key))).toEqual([expect.objectContaining({ key: 'Traveler', element: 'Anemo' })])
    expect(h.nukvah!.builds).toHaveLength(2)
    expect(h.nukvah!.goTeams).toHaveLength(2)
    // another site's file is left alone
    const other = { format: 'GOOD', source: 'Inventory_Kamera', characters: [] }
    expect(fromGo(other)).toBe(other)
  })
})
