// Port of GO libs/gi/sheets/src/Characters/Escoffier/index.tsx: talent rows from the generic kit, A4 shred, C1, C2.
import data from '../../data/characters/Escoffier.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const shredBy = [0, ...[0, 1, 2, 3].map((i) => scalar(sp, 'passive2', i))]

export const Escoffier: Kit = extendGeneric(data, {
  buffs: [
    {
      // A4: Cryo and Hydro RES down by 5/10/15/55% for 1/2/3/4 Hydro or Cryo party members
      id: 'a4', label: t('A4: Cryo and Hydro RES down', 'A4: снижение крио- и гидро-сопротивления'), target: 'team',
      cond: { id: 'a4SkillBurstHit', label: t('After Skill or Burst hits', 'После попадания навыком или взрывом'), kind: 'toggle', default: true },
      value: (c) => {
        if (ascensionFor(c.member(c.owner).level) < 4) return {}
        const n = Math.min(4, (c.tally.element.hydro ?? 0) + (c.tally.element.cryo ?? 0))
        return { cryo_enemyRes_: -shredBy[n], hydro_enemyRes_: -shredBy[n] }
      },
    },
    {
      id: 'c1', label: t('C1: Cryo CRIT DMG +60% (all Hydro/Cryo party)', 'C1: крит. урон крио +60% (отряд только гидро/крио)'), target: 'team', minConst: 1,
      cond: { id: 'c1AfterSkillBurst', label: t('After Skill or Burst', 'После навыка или взрыва'), kind: 'toggle', default: true },
      value: (c) => ((c.tally.element.hydro ?? 0) + (c.tally.element.cryo ?? 0) === 4 && ascensionFor(c.member(c.owner).level) >= 4
        ? { cryo_critDMG_: scalar(sp, 'constellation1', 0) } : {}),
    },
    {
      id: 'c2', label: t('C2: Cryo DMG +240% of ATK to others', 'C2: крио урон +240% атаки другим'), target: 'others', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Cold Dish stacks left', 'Есть стаки холодного блюда'), kind: 'toggle', default: true },
      value: (c) => ({ cryo_dmgInc: scalar(sp, 'constellation2', 1) * ownerTotal(c, 'atk') }),
    },
  ],
})
