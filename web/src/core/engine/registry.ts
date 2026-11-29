// Lookup of game data, kits and gear passives.
import weaponsJson from '../../data/weapons.json'
import type { Buff, Kit } from './types'
import { KITS } from '../kits'
import { genericKit } from '../kits/generic'
import { SET_PASSIVES, WEAPON_PASSIVES } from '../gear'
import { goBuffs, goSet, goWeapon } from '../gear/goGear'
import setsJson from '../../data/artifactSets.json'

export interface CharacterData {
  key: string
  name: Record<string, string>
  element: string
  region: string | null
  weaponType: string
  rarity: number
  lvlCurves: { key: string; base: number; curve: string }[]
  ascensionBonus: Record<string, number[]>
  talents: Record<string, { name: Record<string, string>; rows: unknown[] }>
  skillParam: Record<string, number[][] | number[]>
  passives: Record<string, { name: Record<string, string>; description: Record<string, string> }>
}

export interface WeaponData {
  key: string
  name: Record<string, string>
  weaponType: string
  rarity: number
  lvlCurves: { key: string; base: number; curve: string }[]
  ascensionBonus: Record<string, number[]>
  refinementBonus: Record<string, number[]>
}

const charModules = import.meta.glob('../../data/characters/*.json', { eager: true, import: 'default' })
const characters: Record<string, CharacterData> = {}
for (const [path, mod] of Object.entries(charModules)) {
  const key = path.split('/').pop()!.replace('.json', '')
  characters[key] = mod as CharacterData
}
const weapons = weaponsJson as unknown as Record<string, WeaponData>

export function getCharacter(key: string): CharacterData {
  const c = characters[key]
  if (!c) throw new Error(`Unknown character ${key}`)
  return c
}

/**
 * Elemental Burst Energy cost: the last constant 40–90 row of GO's burst skillParam (the "Energy Cost" row; checked
 * against the game for the whole roster). 0 for Bursts without an Energy cost (Mavuika, Skirk).
 */
export function burstEnergyCost(key: string): number {
  const b = (getCharacter(key) as unknown as { skillParam?: { burst?: number[][] } }).skillParam?.burst ?? []
  for (let i = b.length - 1; i >= 0; i--) if (b[i].every((x) => x === b[i][0]) && [40, 50, 60, 70, 80, 90].includes(b[i][0])) return b[i][0]
  return 0
}

export function getWeapon(key: string): WeaponData {
  const w = weapons[key]
  if (!w) throw new Error(`Unknown weapon ${key}`)
  return w
}

export const getKit = (key: string): Kit | undefined => KITS[key] ?? (characters[key] ? genericKit(characters[key]) : undefined)

const goWeaponCache = new Map<string, Buff[]>()
const goSetCache = new Map<string, Buff[]>()
const setNames = setsJson as unknown as Record<string, { name: Record<'en' | 'ru', string> }>

/** Weapon passive: hand-written (checked against gcsim) where we have one, else Genshin Optimizer's sheet. */
export function weaponBuffs(key: string, refinement: number): Buff[] {
  if (WEAPON_PASSIVES[key]) return WEAPON_PASSIVES[key](refinement)
  const it = goWeapon(key)
  if (!it) return []
  if (!goWeaponCache.has(key)) goWeaponCache.set(key, goBuffs(key, it, weapons[key]?.name as Record<'en' | 'ru', string> ?? { en: key, ru: key }))
  return goWeaponCache.get(key)!
}

/** our engine adds the weapon's stat-only refinement bonus itself unless GO's sheet (which includes it) is used */
export const usesGoWeapon = (key: string) => !WEAPON_PASSIVES[key] && !!goWeapon(key)

export function setBuffs(sets: Record<string, number>): Buff[] {
  const out: Buff[] = []
  for (const [key, pieces] of Object.entries(sets)) {
    const p = SET_PASSIVES[key]
    if (!p) {
      const it = goSet(key)
      if (!it || pieces < 2) continue
      if (!goSetCache.has(key)) goSetCache.set(key, goBuffs(key, it, setNames[key]?.name ?? { en: key, ru: key }))
      out.push(...goSetCache.get(key)!)
      continue
    }
    if (pieces >= 2) out.push(...(p[2] ?? []))
    if (pieces >= 4) out.push(...(p[4] ?? []))
  }
  return out
}

/** Talent parameter row from GO's skillParam arrays (talent level is 1-based). */
export function param(arr: number[], level: number): number {
  return arr[Math.min(level, arr.length) - 1]
}
