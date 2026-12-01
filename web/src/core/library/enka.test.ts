import { describe, expect, it } from 'vitest'
import ids from '../../data/enkaIds.json'
import { enkaToGood, type EnkaAnswer } from './enka'
import { applyImport, planImport } from './good'
import { buildToMember } from './build'
import { emptyLibrary } from './types'
import { defaultMember } from '../../app/state'

// A made-up Enka answer in Enka's documented shape (avatarInfoList, propMap 4001/1002, skillLevelMap, equipList with
// flat.reliquaryMainstat / reliquarySubstats, percentages in percent, artifact level +1).
const I = ids as unknown as { chars: Record<string, [string, number[]]>; travelers: Record<string, number[]>; weapons: Record<string, string>; sets: Record<string, string> }
const hutaoId = Object.entries(I.chars).find(([, v]) => v[0] === 'HuTao')![0]
const homaId = Object.entries(I.weapons).find(([, k]) => k === 'StaffOfHoma')![0]
const cwId = Object.entries(I.sets).find(([, k]) => k === 'CrimsonWitchOfFlames')![0]
const [na, e, q] = I.chars[hutaoId][1]
const relic = (equipType: string, main: string, value: number, subs: [string, number][]) => ({
  itemId: 1, reliquary: { level: 21, mainPropId: 1 },
  flat: { itemType: 'ITEM_RELIQUARY' as const, rankLevel: 5, icon: `UI_RelicIcon_${cwId}_4`, equipType, reliquaryMainstat: { mainPropId: main, statValue: value }, reliquarySubstats: subs.map(([appendPropId, statValue]) => ({ appendPropId, statValue })) },
})
const answer: EnkaAnswer = {
  ttl: 60,
  avatarInfoList: [
    {
      avatarId: +hutaoId, propMap: { 4001: { val: '90' }, 1002: { val: '6' } }, talentIdList: [1], skillLevelMap: { [na]: 10, [e]: 10, [q]: 9 },
      equipList: [
        { itemId: +homaId, weapon: { level: 90, promoteLevel: 6, affixMap: { 1: 0 } }, flat: { itemType: 'ITEM_WEAPON', rankLevel: 5, icon: 'x' } },
        relic('EQUIP_BRACER', 'FIGHT_PROP_HP', 4780, [['FIGHT_PROP_CRITICAL', 10.5], ['FIGHT_PROP_CRITICAL_HURT', 21.8]]),
        relic('EQUIP_RING', 'FIGHT_PROP_FIRE_ADD_HURT', 46.6, [['FIGHT_PROP_CRITICAL', 3.9], ['FIGHT_PROP_HP', 508]]),
      ],
    },
    // the Traveler: element told by the skill ids
    { avatarId: 10000007, propMap: { 4001: { val: '80' }, 1002: { val: '5' } }, skillLevelMap: Object.fromEntries(I.travelers.geo.map((id) => [id, 6])), equipList: [] },
    { avatarId: 99999999, propMap: {}, skillLevelMap: {}, equipList: [] },
  ],
}

describe('Enka import', () => {
  it('a showcase becomes a GOOD file', () => {
    const { good, unknown } = enkaToGood(answer)
    expect(unknown).toEqual(['avatar 99999999'])
    expect(good.characters).toEqual([
      { key: 'HuTao', level: 90, ascension: 6, constellation: 1, talent: { auto: 10, skill: 10, burst: 9 } },
      { key: 'Traveler', level: 80, ascension: 5, constellation: 0, talent: { auto: 6, skill: 6, burst: 6 }, element: 'geo' },
    ])
    expect(good.weapons![0]).toMatchObject({ key: 'StaffOfHoma', refinement: 1, location: 'HuTao' })
    expect(good.artifacts![1]).toMatchObject({ setKey: 'CrimsonWitchOfFlames', slotKey: 'goblet', level: 20, mainStatKey: 'pyro_dmg_' })
  })
  it('through the wizard: an "As in the game" build per character', () => {
    const lib = applyImport(emptyLibrary(), planImport(emptyLibrary(), enkaToGood(answer).good, () => true))
    const b = lib.builds.find((x) => x.charKey === 'HuTao')!
    expect(Object.keys(b.arts).sort()).toEqual(['flower', 'goblet'])
    const m = buildToMember(b, lib, defaultMember('HuTao').weapon)!.member
    expect(m.artifacts.real!.critRate_).toBeCloseTo(0.144, 6)
    expect(lib.builds.find((x) => x.charKey === 'TravelerGeo')).toBeDefined()
  })
})
