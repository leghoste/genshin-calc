// Port of GO libs/gi/sheets/src/Characters/Jean/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Jean.json'
import type { Kit } from '../engine/types'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: C1 Skill DMG +40% when held for 1s+; C4 enemy Anemo RES −40% in the Dandelion Field
export const Jean: Kit = extendGeneric(data, {
  buffs: [
    { id: 'c1', label: t('C1: Skill DMG +40% (held 1s+)', 'C1: урон навыка +40% (удержание 1 с+)'), target: 'self', minConst: 1,
      cond: { id: 'c1', label: t('Skill held 1s+', 'Навык удержан 1 с+'), kind: 'toggle', default: true }, value: () => ({ skill_dmg_: scalar(sp, 'constellation1', 0) }) },
    { id: 'c4', label: t('C4: enemy Anemo RES −40% in the Dandelion Field', 'C4: анемо сопр. врага −40% в поле одуванчиков'), target: 'team', minConst: 4,
      cond: { id: 'c4', label: t('Enemy in the field', 'Враг в поле'), kind: 'toggle', default: true }, value: () => ({ anemo_enemyRes_: -Math.abs(scalar(sp, 'constellation4', 0)) }) },
  ],
})
