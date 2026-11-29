// Port of GO libs/gi/sheets/src/Characters/Thoma/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Thoma.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): Fiery Collapse DMG + 2.2% Max HP; C6 party Normal/Charged/Plunging DMG +15% after a Blazing Barrier
export const Thoma: Kit = extendGeneric(data, {
  drop: ['burst1'],
  hits: [
    { id: 'collapse', label: t('Burst: Fiery Collapse', 'Взрыв: огненное обрушение'), talent: 'burst', element: 'pyro', move: 'burst',
      kind: { type: 'talent', scaling: { atk: sp.burst[1] } },
      extra: (c) => (ascensionFor(c.member(c.owner).level) >= 4 ? { burst_dmgInc: scalar(sp, 'passive2', 0) * ownerTotal(c, 'hp') } : {}) },
  ],
  buffs: [
    { id: 'c6', label: t('C6: party Normal/Charged/Plunging DMG +15%', 'C6: урон обычных/заряженных/в падении отряда +15%'), target: 'team', minConst: 6,
      cond: { id: 'c6AfterBarrier', label: t('After a Blazing Barrier (6s)', 'После пылающего барьера (6 с)'), kind: 'toggle', default: true },
      value: () => ({ normal_dmg_: scalar(sp, 'constellation6', 0), charged_dmg_: scalar(sp, 'constellation6', 0), plunging_dmg_: scalar(sp, 'constellation6', 0) }) },
  ],
})
