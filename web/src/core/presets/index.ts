import type { Rotation } from '../engine/rotation'
import type { TeamCtx, Text } from '../engine/types'
import { zibaiLunarRotation, zibaiLunarTeam } from './zibaiLunar'

export interface Preset {
  id: string
  name: Text
  description: Text
  /** character keys in slot order */
  members: string[]
  team: () => TeamCtx
  rotation: () => Rotation
}

export const PRESETS: Preset[] = [
  {
    id: 'zibai-lunar',
    name: { en: 'Zibai Lunar-Crystallize', ru: 'Цзы Бай: лунная кристаллизация' },
    description: {
      en: 'Columbina E (Q) → Linnea E → Illuga Q E → Zibai E, [N4 + Stride] ×4, N1 Q. Two 18s rotations, Columbina Burst every other one.',
      ru: 'Колумбина E (Q) → Линнея E → Иллуга Q E → Цзы Бай E, [N4 + поступь] ×4, N1 Q. Две ротации по 18 с, ульта Колумбины через одну.',
    },
    members: ['Zibai', 'Linnea', 'Columbina', 'Illuga'],
    team: () => zibaiLunarTeam({ zibaiSig: true, linneaSig: true }),
    rotation: zibaiLunarRotation,
  },
]

/** A preset whose members are exactly the team's (any order is not supported: slots matter). */
export function presetFor(keys: string[]): Preset | undefined {
  return PRESETS.find((p) => p.members.length === keys.length && p.members.every((k, i) => k === keys[i]))
}
