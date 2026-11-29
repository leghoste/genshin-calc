// Port of GO libs/gi/sheets/src/Characters/Amber/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Amber.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 Burst CRIT Rate +10%; passive2 ATK +15% after a weak-point Aimed Shot; C6 party ATK +15% during the Burst
export const Amber: Kit = extendGeneric(data, {
  buffs: [
    { id: 'a1', label: t('A1: Burst CRIT Rate +10%', 'A1: шанс крита взрыва +10%'), target: 'self', minAsc: 1,
      value: (c) => (ascensionFor(c.member(c.owner).level) >= 1 ? { burst_critRate_: scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t('A4: ATK +15% after a weak-point Aimed Shot', 'A4: атака +15% после прицельного в уязвимое место'), target: 'self', minAsc: 4,
      cond: { id: 'A4', label: t('Weak point hit (10s)', 'Попадание в уязвимое место (10 с)'), kind: 'toggle', default: false }, value: () => ({ atk_: scalar(sp, 'passive2', 0) }) },
    { id: 'c6', label: t('C6: party ATK +15% during the Burst', 'C6: атака отряда +15% во время взрыва'), target: 'team', minConst: 6,
      cond: { id: 'C6', label: t('During the Burst', 'Во время взрыва'), kind: 'toggle', default: true }, value: () => ({ atk_: scalar(sp, 'constellation6', 1) }) },
  ],
})
