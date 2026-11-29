// Port of GO libs/gi/sheets/src/Characters/Yaoyao/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Yaoyao.json'
import type { Kit } from '../engine/types'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: C1 on-field character Dendro DMG +15% after a radish explodes; C4 EM + 0.3% of her Max HP (premod, max 120) after
// her Skill/Burst (GO total stage)
export const Yaoyao: Kit = extendGeneric(data, {
  buffs: [
    { id: 'c1', label: t('C1: on-field Dendro DMG +15% after a radish explodes', 'C1: дендро урон активного +15% после взрыва редиса'), target: 'active', minConst: 1,
      cond: { id: 'c1Explode', label: t('Radish exploded (8s)', 'Редис взорвался (8 с)'), kind: 'toggle', default: true }, value: () => ({ dendro_dmg_: scalar(sp, 'constellation1', 1) }) },
    { id: 'c4', label: t('C4: EM + 0.3% of Max HP (max 120)', 'C4: МС + 0,3% макс. HP (до 120)'), target: 'self', minConst: 4,
      cond: { id: 'c4AfterSkillBurst', label: t('After her Skill/Burst (8s)', 'После её навыка/взрыва (8 с)'), kind: 'toggle', default: true },
      value: (c) => ({ eleMas_total: Math.min(scalar(sp, 'constellation4', 2), scalar(sp, 'constellation4', 0) * (c.premod[c.owner].hp ?? 0)) }) },
  ],
})
