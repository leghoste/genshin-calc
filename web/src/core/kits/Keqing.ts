// Port of GO libs/gi/sheets/src/Characters/Keqing/index.tsx.
import data from '../../data/characters/Keqing.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// passive1: Electro infusion after recasting Stellar Restoration; passive2: CRIT Rate and ER +15% after the Burst;
// C1 extra hit 50% ATK; C4 ATK +25% after a reaction; C6 Electro DMG +6% per stack (4)
export const Keqing: Kit = extendGeneric(data, {
  infusion: { element: 'electro', when: (c) => ascensionFor(c.member(c.owner).level) >= 1 && !!num(c.cond('afterRecast')) },
  hits: [
    { id: 'c1', label: t('C1: blink hit (50% ATK)', 'C1: удар при перемещении (50% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation1', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 1 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Electro infusion after the recast', 'A1: электро наделение после повторного навыка'), target: 'self',
      cond: { id: 'afterRecast', label: t('After Stellar Restoration recast (5s)', 'После повторного навыка (5 с)'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: CRIT Rate and ER +15% after the Burst', 'A4: шанс крита и ВЭ +15% после взрыва'), target: 'self', minAsc: 4,
      cond: { id: 'afterBurst', label: t('After the Burst (8s)', 'После взрыва (8 с)'), kind: 'toggle', default: true },
      value: () => ({ critRate_: scalar(sp, 'passive2', 0), enerRech_: scalar(sp, 'passive2', 1) }) },
    { id: 'c4', label: t('C4: ATK +25% after an Electro reaction', 'C4: атака +25% после электро реакции'), target: 'self', minConst: 4,
      cond: { id: 'afterReact', label: t('After a reaction (10s)', 'После реакции (10 с)'), kind: 'toggle', default: true },
      value: () => ({ atk_: scalar(sp, 'constellation4', 1) }) },
    { id: 'c6', label: t('C6: Electro DMG +6% per stack', 'C6: электро урон +6% за стак'), target: 'self', minConst: 6,
      cond: { id: 'c6Stack', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => ({ electro_dmg_: Math.min(4, num(c.cond('c6Stack'))) * scalar(sp, 'constellation6', 0) }) },
  ],
})
