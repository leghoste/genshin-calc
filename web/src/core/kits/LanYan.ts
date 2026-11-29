// Port of GO libs/gi/sheets/src/Characters/LanYan/index.tsx (talent hits from the generic table).
import data from '../../data/characters/LanYan.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): Skill DMG + 309% EM, Burst DMG + 774% EM; C4 party EM +60 after the Burst
export const LanYan: Kit = extendGeneric(data, {
  buffs: [
    { id: 'a4', label: t('A4: Skill/Burst DMG + 309%/774% EM', 'A4: урон навыка/взрыва + 309%/774% МС'), target: 'self', minAsc: 4,
      value: (c) => (ascensionFor(c.member(c.owner).level) >= 4 ? { skill_dmgInc: scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas'), burst_dmgInc: scalar(sp, 'passive2', 1) * ownerTotal(c, 'eleMas') } : {}) },
    { id: 'c4', label: t('C4: party EM +60 after the Burst', 'C4: МС отряда +60 после взрыва'), target: 'team', minConst: 4,
      cond: { id: 'c4AfterBurst', label: t('After the Burst (12s)', 'После взрыва (12 с)'), kind: 'toggle', default: true }, value: () => ({ eleMas: scalar(sp, 'constellation4', 0) }) },
  ],
})
