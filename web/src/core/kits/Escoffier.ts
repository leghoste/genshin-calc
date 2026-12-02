// Port of GO libs/gi/sheets/src/Characters/Escoffier/index.tsx: talent rows from the generic kit, A4 shred, C1, C2.
import data from '../../data/characters/Escoffier.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const shredBy = [0, ...[0, 1, 2, 3].map((i) => scalar(sp, 'passive2', i))]

export const Escoffier: Kit = extendGeneric(data, {
  hits: [
    // C6: one more Parfait when the active character's Normal, Charged or Plunging Attack hits (every 0.5s, 6 per Skill)
    { id: 'c6', label: t('C6: Special-Grade Frosty Parfait', 'C6: Морозное парфе высшего сорта'), talent: 'skill', element: 'cryo', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    {
      // A4: Cryo and Hydro RES down by 5/10/15/55% for 1/2/3/4 Hydro or Cryo party members
      id: 'a4', label: t('A4: Cryo and Hydro RES down', 'A4: снижение крио- и гидро-сопротивления'), target: 'team',
      cond: { id: 'a4SkillBurstHit', label: t('After Skill or Burst hits', 'После попадания навыком или взрывом'), kind: 'toggle', default: true },
      value: (c) => {
        if (ascOf(c.member(c.owner)) < 4) return {}
        const n = Math.min(4, (c.tally.element.hydro ?? 0) + (c.tally.element.cryo ?? 0))
        return { cryo_enemyRes_: -shredBy[n], hydro_enemyRes_: -shredBy[n] }
      },
    },
    {
      id: 'c1', label: t('C1: Cryo CRIT DMG +60% (all Hydro/Cryo party)', 'C1: крит. урон крио +60% (отряд только гидро/крио)'), target: 'team', minConst: 1,
      cond: { id: 'c1AfterSkillBurst', label: t('After Skill or Burst', 'После навыка или взрыва'), kind: 'toggle', default: true },
      value: (c) => ((c.tally.element.hydro ?? 0) + (c.tally.element.cryo ?? 0) === 4 && ascOf(c.member(c.owner)) >= 4
        ? { cryo_critDMG_: scalar(sp, 'constellation1', 0) } : {}),
    },
    {
      // C2: 5 Cold Dishes per Skill or Burst, each spent by one Cryo hit (Normal, Charged, Plunging, Skill or Burst) of
      // the on-field character other than Escoffier
      id: 'c2', label: t('C2: Cryo DMG +240% of ATK to the active character (5 hits)', 'C2: крио урон +240% атаки активному (5 попаданий)'), target: 'active', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Cold Dish stacks left', 'Есть стаки холодного блюда'), kind: 'toggle', default: true },
      value: (c) => (c.team.active === c.owner ? {} : { cryo_dmgInc: scalar(sp, 'constellation2', 1) * ownerTotal(c, 'atk') }),
    },
  ],
})
