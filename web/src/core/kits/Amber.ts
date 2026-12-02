// Port of GO libs/gi/sheets/src/Characters/Amber/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Amber.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 Burst CRIT Rate +10%; passive2 ATK +15% after a weak-point Aimed Shot; C6 party ATK +15% during the Burst
// C1: a second arrow per Aimed Shot for 20% of the first; C2: a manually detonated Baron Bunny deals 200% more
const A = sp.auto, S = sp.skill
export const Amber: Kit = extendGeneric(data, {
  hits: [
    { id: 'c1Aim', label: t('C1: second arrow (20% of an Aimed Shot)', 'C1: вторая стрела (20% прицельного)'), talent: 'auto', element: 'physical', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[5] } }, special: () => scalar(sp, 'constellation1', 0), enabled: (c) => c.member(c.owner).constellation >= 1 },
    { id: 'c1Full', label: t('C1: second arrow (20% of a Fully-Charged Shot)', 'C1: вторая стрела (20% заряженного)'), talent: 'auto', element: 'pyro', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[6] } }, special: () => scalar(sp, 'constellation1', 0), enabled: (c) => c.member(c.owner).constellation >= 1 },
    { id: 'c2Manual', label: t('C2: Baron Bunny, manual detonation (+200%)', 'C2: Барон Зайчик, ручной подрыв (+200%)'), talent: 'skill', element: 'pyro', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[1] } }, special: () => 1 + scalar(sp, 'constellation2', 0), enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Burst CRIT Rate +10%', 'A1: шанс крита взрыва +10%'), target: 'self', minAsc: 1,
      value: (c) => (ascOf(c.member(c.owner)) >= 1 ? { burst_critRate_: scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t('A4: ATK +15% after a weak-point Aimed Shot', 'A4: атака +15% после прицельного в уязвимое место'), target: 'self', minAsc: 4,
      cond: { id: 'A4', label: t('Weak point hit (10s)', 'Попадание в уязвимое место (10 с)'), kind: 'toggle', default: false }, value: () => ({ atk_: scalar(sp, 'passive2', 0) }) },
    { id: 'c6', label: t('C6: party ATK +15% during the Burst', 'C6: атака отряда +15% во время взрыва'), target: 'team', minConst: 6,
      cond: { id: 'C6', label: t('During the Burst', 'Во время взрыва'), kind: 'toggle', default: true }, value: () => ({ atk_: scalar(sp, 'constellation6', 1) }) },
  ],
})
