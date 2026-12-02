// An Enka (enka.network) showcase into the library: the characters a player shows in their in-game profile, each with
// what it wears. Enka's API cannot be called from a browser on another site (no CORS headers), so the request goes
// through a small proxy of the site's own (tools/enka-proxy: a Cloudflare Worker); until one is set up the feature is
// off (ENKA_PROXY). The answer becomes a GOOD file and goes through the usual import wizard.
import ids from '../../data/enkaIds.json'
import type { Good } from './good'
import type { Slot } from './types'

const IDS = ids as unknown as { chars: Record<string, [string, number[]]>; travelers: Record<string, number[]>; weapons: Record<string, string>; sets: Record<string, string> }

/** the proxy's address: the site's own Worker (tools/enka-proxy, deployed 2026-12-01 on Max's Cloudflare account),
 * overridable at build time (VITE_ENKA_PROXY) or, for testing, in this browser (localStorage enkaProxy) */
export const ENKA_PROXY: string | undefined =
  (typeof localStorage !== 'undefined' && localStorage.getItem('enkaProxy')) || (import.meta.env?.VITE_ENKA_PROXY as string | undefined) || 'https://nukvah-enka.ghoust4r.workers.dev'

interface EnkaEquip {
  itemId: number
  weapon?: { level: number; promoteLevel?: number; affixMap?: Record<string, number> }
  reliquary?: { level: number; mainPropId: number }
  flat: {
    itemType: 'ITEM_WEAPON' | 'ITEM_RELIQUARY'
    rankLevel: number
    icon: string
    equipType?: string
    reliquaryMainstat?: { mainPropId: string; statValue: number }
    reliquarySubstats?: { appendPropId: string; statValue: number }[]
  }
}
interface EnkaAvatar {
  avatarId: number
  propMap: Record<string, { val?: string }>
  talentIdList?: number[]
  skillLevelMap: Record<string, number>
  equipList: EnkaEquip[]
}
export interface EnkaAnswer { playerInfo?: { nickname?: string; level?: number }; avatarInfoList?: EnkaAvatar[]; ttl?: number }

const SLOT: Record<string, Slot> = { EQUIP_BRACER: 'flower', EQUIP_NECKLACE: 'plume', EQUIP_SHOES: 'sands', EQUIP_RING: 'goblet', EQUIP_DRESS: 'circlet' }
/** Enka's FIGHT_PROP ids as GOOD keys */
export const PROP: Record<string, string> = {
  FIGHT_PROP_HP: 'hp', FIGHT_PROP_ATTACK: 'atk', FIGHT_PROP_DEFENSE: 'def', FIGHT_PROP_HP_PERCENT: 'hp_', FIGHT_PROP_ATTACK_PERCENT: 'atk_',
  FIGHT_PROP_DEFENSE_PERCENT: 'def_', FIGHT_PROP_ELEMENT_MASTERY: 'eleMas', FIGHT_PROP_CHARGE_EFFICIENCY: 'enerRech_', FIGHT_PROP_CRITICAL: 'critRate_',
  FIGHT_PROP_CRITICAL_HURT: 'critDMG_', FIGHT_PROP_HEAL_ADD: 'heal_', FIGHT_PROP_PHYSICAL_ADD_HURT: 'physical_dmg_', FIGHT_PROP_FIRE_ADD_HURT: 'pyro_dmg_',
  FIGHT_PROP_WATER_ADD_HURT: 'hydro_dmg_', FIGHT_PROP_ELEC_ADD_HURT: 'electro_dmg_', FIGHT_PROP_ICE_ADD_HURT: 'cryo_dmg_', FIGHT_PROP_WIND_ADD_HURT: 'anemo_dmg_',
  FIGHT_PROP_ROCK_ADD_HURT: 'geo_dmg_', FIGHT_PROP_GRASS_ADD_HURT: 'dendro_dmg_',
}

/** the Traveler's element: the one whose skill ids the showcase's skillLevelMap has */
function travelerElement(a: EnkaAvatar): string | undefined {
  const have = new Set(Object.keys(a.skillLevelMap).map(Number))
  return Object.entries(IDS.travelers).find(([, s]) => s.slice(1).every((id) => have.has(id)))?.[0]
}

/** GOOD from an Enka showcase, and which twin the player's Traveler is when the showcase has them (avatar 10000005 is
 * Aether, 10000007 Lumine, as in Project Amber): 'M' or 'F', the site's look (app/icons.tsx) */
export function enkaToGood(x: EnkaAnswer): { good: Good; unknown: string[]; twin?: 'F' | 'M' } {
  const unknown: string[] = []
  let twin: 'F' | 'M' | undefined
  const good: Good & Required<Pick<Good, 'characters' | 'weapons' | 'artifacts'>> = { format: 'GOOD', version: 2, source: 'Enka', characters: [], weapons: [], artifacts: [] }
  for (const a of x.avatarInfoList ?? []) {
    const traveler = a.avatarId === 10000005 || a.avatarId === 10000007
    if (traveler) twin = a.avatarId === 10000007 ? 'F' : 'M'
    const ele = traveler ? travelerElement(a) : undefined
    const known = IDS.chars[String(a.avatarId)]
    if (!traveler && !known) { unknown.push(`avatar ${a.avatarId}`); continue }
    if (traveler && !ele) { unknown.push('Traveler (element)'); continue }
    const key = traveler ? 'Traveler' : known![0]
    const skills = traveler ? IDS.travelers[ele!] : known![1]
    const lv = (id: number) => a.skillLevelMap[String(id)] ?? 1
    const level = +(a.propMap['4001']?.val ?? 1)
    const ascension = +(a.propMap['1002']?.val ?? 0)
    good.characters.push({ key, level, ascension, constellation: a.talentIdList?.length ?? 0, talent: { auto: lv(skills[0]), skill: lv(skills[1]), burst: lv(skills[2]) }, ...(ele ? { element: ele } : {}) })
    for (const e of a.equipList) {
      if (e.flat.itemType === 'ITEM_WEAPON' && e.weapon) {
        const wk = IDS.weapons[String(e.itemId)]
        if (!wk) { unknown.push(`weapon ${e.itemId}`); continue }
        const refine = Object.values(e.weapon.affixMap ?? {})[0] ?? 0
        good.weapons.push({ key: wk, level: e.weapon.level, ascension: e.weapon.promoteLevel ?? 0, refinement: refine + 1, location: key })
      } else if (e.flat.itemType === 'ITEM_RELIQUARY' && e.reliquary) {
        const setId = e.flat.icon.match(/RelicIcon_(\d+)_/)?.[1]
        const sk = setId ? IDS.sets[setId] : undefined
        const slot = SLOT[e.flat.equipType ?? '']
        const main = PROP[e.flat.reliquaryMainstat?.mainPropId ?? '']
        if (!sk) { unknown.push(`artifact set ${setId}`); continue }
        if (!slot || !main) continue
        good.artifacts.push({
          setKey: sk, slotKey: slot, rarity: e.flat.rankLevel, level: Math.max(0, e.reliquary.level - 1), mainStatKey: main, location: key,
          // Enka gives percentage substats in percent, as GOOD does
          substats: (e.flat.reliquarySubstats ?? []).map((s) => ({ key: PROP[s.appendPropId] ?? '', value: s.statValue })).filter((s) => s.key),
        })
      }
    }
  }
  return { good, unknown: [...new Set(unknown)], twin }
}

/** the showcase of a UID through the proxy */
export async function fetchEnka(uid: string, proxy = ENKA_PROXY): Promise<EnkaAnswer> {
  if (!proxy) throw new Error('no Enka proxy is set up')
  if (!/^\d{9,10}$/.test(uid)) throw new Error('a UID is 9 or 10 digits')
  const r = await fetch(`${proxy.replace(/\/$/, '')}/uid/${uid}`)
  if (r.status === 400) throw new Error('wrong UID format')
  if (r.status === 404) throw new Error('no player with this UID')
  if (r.status === 424) throw new Error('the game is under maintenance, try later')
  if (r.status === 429) throw new Error('too many requests, try again in a minute')
  if (!r.ok) throw new Error(`Enka answered ${r.status}`)
  return r.json() as Promise<EnkaAnswer>
}
