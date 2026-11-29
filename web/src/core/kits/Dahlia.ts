// Dahlia (GO libs/gi/sheets/src/Characters/Dahlia/index.tsx): her passives and constellations give ATK SPD and shield
// strength only, so the talent hits from the generic table are her whole damage kit.
import data from '../../data/characters/Dahlia.json'
import type { Kit } from '../engine/types'
import { extendGeneric } from './util'

export const Dahlia: Kit = extendGeneric(data, {})
