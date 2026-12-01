import { describe, expect, it } from 'vitest'
import { akashaToGood, readAkasha, statKey, type AkashaExport } from './akasha'
import { applyImport, planImport } from './good'
import { buildToMember } from './build'
import { emptyLibrary } from './types'
import { defaultMember } from '../../app/state'

// A made-up Akasha export in the shape the bookmarklet saves (the field names and units Akasha's API gives:
// equipType, level +1, percentages in percent, "Crit RATE"...).
const art = (id: string, equipType: string, mainStatKey: string, substats: Record<string, number>, setName = 'Crimson Witch of Flames') =>
  ({ id, setName, equipType, level: 21, stars: 5, mainStatKey, substats })
const pieces = [
  art('f1', 'EQUIP_BRACER', 'Flat HP', { 'Crit RATE': 10.5, 'Crit DMG': 21.8, 'ATK%': 5.8, 'Elemental Mastery': 23 }),
  art('p1', 'EQUIP_NECKLACE', 'Flat ATK', { 'Crit RATE': 7, 'Crit DMG': 14, 'HP%': 9.9, 'Elemental Mastery': 40 }),
  art('s1', 'EQUIP_SHOES', 'HP%', { 'Crit RATE': 3.5, 'Crit DMG': 28, 'Flat ATK': 18, 'Energy Recharge': 5.2 }),
  art('g1', 'EQUIP_RING', 'Pyro DMG Bonus', { 'Crit RATE': 6.6, 'Crit DMG': 13.2, 'Flat HP': 508, 'Elemental Mastery': 19 }),
  art('c1', 'EQUIP_DRESS', 'Crit DMG', { 'Crit RATE': 10.1, 'HP%': 14.6, 'Flat ATK': 33, 'Elemental Mastery': 16 }),
]
const x: AkashaExport = {
  format: 'nukvah-akasha', v: 1, uid: '700000001',
  builds: [
    { type: 'current', name: 'Hu Tao', element: 'Pyro', level: 90, ascension: 6, constellation: 1, talents: { auto: 10, skill: 10, burst: 9 },
      weapon: { name: 'Staff of Homa', level: 90, ascension: 6, refinement: 1 }, updated: 2000, arts: pieces },
    // an older build of the same character, on another weapon, sharing four pieces and with another circlet
    { type: 'Abyss', name: 'Hu Tao', element: 'Pyro', level: 90, ascension: 6, constellation: 1, talents: { auto: 10, skill: 10, burst: 9 },
      weapon: { name: "Dragon's Bane", level: 90, ascension: 6, refinement: 5 }, updated: 1000,
      arts: [...pieces.slice(0, 4), art('c2', 'EQUIP_DRESS', 'Crit RATE', { 'Crit DMG': 30, 'HP%': 10, 'Flat ATK': 20, 'Elemental Mastery': 30 })] },
    { type: 'current', name: 'Aether', element: 'Geo', level: 80, ascension: 5, constellation: 6, talents: { auto: 1, skill: 6, burst: 6 }, updated: 500, arts: [] },
    { type: 'current', name: 'Some New Character', level: 90, ascension: 6, constellation: 0, talents: { auto: 1, skill: 1, burst: 1 }, updated: 400, arts: [] },
  ],
}
const known = (k: string) => k !== 'NotACharacter'

describe('Akasha import', () => {
  it('reads Akasha stat names', () => {
    expect(statKey('Crit RATE')).toBe('critRate_')
    expect(statKey('ATK%')).toBe('atk_')
    expect(statKey('Flat ATK')).toBe('atk')
    expect(statKey('Pyro DMG Bonus')).toBe('pyro_dmg_')
    expect(statKey('Energy Recharge')).toBe('enerRech_')
  })
  it('an export becomes a GOOD file: each character, weapon and piece once, unknown names listed', () => {
    const { good, unknown } = akashaToGood(readAkasha(JSON.stringify(x)))
    expect(unknown).toEqual(['Some New Character'])
    expect(good.characters!.map((c) => c.key)).toEqual(['HuTao', 'Traveler'])
    expect(good.weapons).toHaveLength(2)
    expect(good.artifacts).toHaveLength(6)
    expect(good.artifacts![0]).toMatchObject({ setKey: 'CrimsonWitchOfFlames', slotKey: 'flower', level: 20, mainStatKey: 'hp' })
    expect(good.nukvah!.builds).toHaveLength(1)
  })
  it('through the wizard: the newest build is "As in the game", the older one a named build on shared pieces', () => {
    const { good } = akashaToGood(x)
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), good, known))
    const ingame = lib.builds.find((b) => b.ingame && b.charKey === 'HuTao')!
    const abyss = lib.builds.find((b) => b.name === 'Abyss')!
    expect(Object.keys(ingame.arts)).toHaveLength(5)
    expect(abyss.arts.flower).toBe(ingame.arts.flower)
    expect(abyss.arts.circlet).not.toBe(ingame.arts.circlet)
    expect(lib.weapons.find((w) => w.id === abyss.weaponId)!.key).toBe('DragonsBane')
    expect(lib.builds.find((b) => b.charKey === 'TravelerGeo')).toBeDefined()
    const m = buildToMember(ingame, lib, defaultMember('HuTao').weapon)!.member
    expect(m.artifacts.real!.critRate_).toBeCloseTo((10.5 + 7 + 3.5 + 6.6 + 10.1) / 100, 6)
    expect(m.artifacts.sets).toEqual({ CrimsonWitchOfFlames: 4 })
    // the same export again: nothing new
    const again = planImport(lib, akashaToGood(x).good, known)
    expect([...again.chars, ...again.weapons, ...again.arts].every((i) => i.kind === 'same')).toBe(true)
  })
})
