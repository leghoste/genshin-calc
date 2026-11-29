// Port of GO libs/gi/sheets/src/Characters/Aino/index.tsx. Talent rows from the generic kit.
import data from '../../data/characters/Aino.json'
import type { Kit } from '../engine/types'
import { allLunar, extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam

export const Aino: Kit = extendGeneric(data, {
  hits: [
    { id: 'c2', label: t('C2: extra hit (25% ATK + 100% EM)', 'C2: доп. удар (25% атаки + 100% МС)'), talent: 'burst', element: 'hydro', move: 'burst',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) + scalar(sp, 'constellation2', 1) * (stats.eleMas ?? 0) },
      enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Burst DMG from EM', 'A4: урон взрыва от МС'), target: 'self', minAsc: 4,
      value: (c) => ({ burst_dmgInc: scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas') }) },
    { id: 'c1self', label: t('C1: EM +80', 'C1: МС +80'), target: 'self', minConst: 1,
      cond: { id: 'c1AfterSkillOrBurst', label: t('After Skill or Burst', 'После навыка или взрыва'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'constellation1', 0) }) },
    { id: 'c1active', label: t('C1: EM +80 to the active character', 'C1: МС +80 активному'), target: 'active', minConst: 1,
      cond: { id: 'c1AfterSkillOrBurst', label: t('After Skill or Burst', 'После навыка или взрыва'), kind: 'toggle', default: true },
      value: (c) => (c.target === c.owner ? {} : { eleMas: scalar(sp, 'constellation1', 0) }) },
    { id: 'c6', label: t('C6: active character Lunar Reaction DMG', 'C6: урон лунных реакций активному'), target: 'active', minConst: 6,
      cond: { id: 'c6AfterBurst', label: t('After Burst (15s)', 'После взрыва (15 с)'), kind: 'toggle', default: true },
      value: (c) => allLunar('_dmg_', scalar(sp, 'constellation6', 0) + (c.tally.moonsign >= 2 ? scalar(sp, 'constellation6', 1) : 0)) },
  ],
})
