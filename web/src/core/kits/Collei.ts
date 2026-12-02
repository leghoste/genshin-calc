// Port of GO libs/gi/sheets/src/Characters/Collei/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Collei.json'
import type { Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive1 (A1): Sprout, 40% ATK Dendro DMG per tick after the Skill triggers a Dendro reaction (Skill DMG);
// C4 teammates EM +60 after the Burst
export const Collei: Kit = extendGeneric(data, {
  hits: [
    { id: 'sprout', label: t('A1: Sprout (40% ATK, per tick)', 'A1: росток (40% атаки, за тик)'), talent: 'skill', element: 'dendro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) }, enabled: (c) => ascOf(c.member(c.owner)) >= 1 },
    // C6: a miniature Cuilein-Anbar where the Floral Ring hits, once per Floral Brush (no Skill or Burst DMG bonus)
    { id: 'c6', label: t('C6: miniature Cuilein-Anbar', 'C6: мини Куилейн-Анбар'), talent: 'skill', element: 'dendro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'c4', label: t('C4: teammates EM +60 after the Burst', 'C4: МС союзников +60 после взрыва'), target: 'others', minConst: 4,
      cond: { id: 'afterBurst', label: t('After the Burst (12s)', 'После взрыва (12 с)'), kind: 'toggle', default: true }, value: () => ({ eleMas: scalar(sp, 'constellation4', 0) }) },
  ],
})
