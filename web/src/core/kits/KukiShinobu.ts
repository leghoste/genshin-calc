// Port of GO libs/gi/sheets/src/Characters/KukiShinobu/index.tsx (talent hits from the generic table).
import data from '../../data/characters/KukiShinobu.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): Grass Ring of Sanctification DMG + 25% EM (GO: Skill DMG flat); C6 EM +150 after the trigger
// (the Burst's "Total DMG" rows are sums of ticks, not hits)
export const KukiShinobu: Kit = extendGeneric(data, {
  drop: ['burst1', 'burst1_1'],
  hits: [
    // C4: Thundergrass Mark, 9.7% of her Max HP, once per 5s on the ring holder's Normal/Charged/Plunging hits (Skill DMG;
    // the A4 addition belongs to the ring alone)
    { id: 'c4', label: t('C4: Thundergrass Mark', 'C4: метка громовой травы'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'talent', scaling: { hp: Array(15).fill(scalar(sp, 'constellation4', 0)) } }, enabled: (c) => c.member(c.owner).constellation >= 4,
      extra: (c) => (ascOf(c.member(c.owner)) >= 4 ? { skill_dmgInc: -scalar(sp, 'passive2', 1) * ownerTotal(c, 'eleMas') } : {}) },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Skill DMG + 25% EM', 'A4: урон навыка + 25% МС'), target: 'self', minAsc: 4,
      value: (c) => (ascOf(c.member(c.owner)) >= 4 ? { skill_dmgInc: scalar(sp, 'passive2', 1) * ownerTotal(c, 'eleMas') } : {}) },
    { id: 'c6', label: t('C6: EM +150 after the lethal-hit protection triggers', 'C6: МС +150 после срабатывания защиты от смерти'), target: 'self', minConst: 6,
      cond: { id: 'c6', label: t('Triggered (15s)', 'Сработало (15 с)'), kind: 'toggle', default: false }, value: () => ({ eleMas: scalar(sp, 'constellation6', 2) }) },
  ],
})
