// Port of GO libs/gi/sheets/src/Characters/Kaeya/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Kaeya.json'
import type { Kit } from '../engine/types'
import { extendGeneric, t } from './util'

// GO: C1 Normal/Charged CRIT Rate +15% vs Cryo-affected enemies (GO constant 0.15)
export const Kaeya: Kit = extendGeneric(data, {
  buffs: [
    { id: 'c1', label: t('C1: Normal/Charged CRIT Rate +15% vs Cryo-affected', 'C1: шанс крита обычных/заряженных +15% по врагам под крио'), target: 'self', minConst: 1,
      cond: { id: 'CryoC1', label: t('Enemy affected by Cryo', 'Враг под крио'), kind: 'toggle', default: true },
      value: () => ({ normal_critRate_: 0.15, charged_critRate_: 0.15 }) },
  ],
})
