import type { Kit } from '../engine/types'
import { Columbina } from './Columbina'
import { Illuga } from './Illuga'
import { Linnea } from './Linnea'
import { Zibai } from './Zibai'
import { Ineffa } from './Ineffa'
import { Flins } from './Flins'
import { Lauma } from './Lauma'
import { Nefer } from './Nefer'
import { Aino } from './Aino'
import { Jahoda } from './Jahoda'
import { Bennett } from './Bennett'
import { Citlali } from './Citlali'
import { Xilonen } from './Xilonen'
import { Mavuika } from './Mavuika'

/** Hand-ported kits. Characters without a kit still get base stats and generic talent rows. */
export const KITS: Record<string, Kit> = { Zibai, Linnea, Columbina, Illuga, Ineffa, Flins, Lauma, Nefer, Aino, Jahoda, Bennett, Citlali, Xilonen, Mavuika }
