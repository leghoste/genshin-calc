import type { Kit } from '../engine/types'
import { Columbina } from './Columbina'
import { Illuga } from './Illuga'
import { Linnea } from './Linnea'
import { Zibai } from './Zibai'

/** Hand-ported kits. Characters without a kit still get base stats and generic talent rows. */
export const KITS: Record<string, Kit> = { Zibai, Linnea, Columbina, Illuga }
