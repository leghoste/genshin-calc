// Port of GO libs/gi/sheets/src/Characters/Collei/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Collei.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive1 (A1): Sprout, 40% ATK Dendro DMG per tick after the Skill triggers a Dendro reaction (Skill DMG);
// C4 teammates EM +60 after the Burst
export const Collei: Kit = extendGeneric(data, {
  hits: [
    { id: 'sprout', label: t('A1: Sprout (40% ATK, per tick)', 'A1: росток (40% атаки, за тик)'), talent: 'skill', element: 'dendro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) }, enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
  ],
  buffs: [
    { id: 'c4', label: t('C4: teammates EM +60 after the Burst', 'C4: МС союзников +60 после взрыва'), target: 'others', minConst: 4,
      cond: { id: 'afterBurst', label: t('After the Burst (12s)', 'После взрыва (12 с)'), kind: 'toggle', default: true }, value: () => ({ eleMas: scalar(sp, 'constellation4', 0) }) },
  ],
})
