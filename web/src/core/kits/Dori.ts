// Port of GO libs/gi/sheets/src/Characters/Dori/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Dori.json'
import type { Kit } from '../engine/types'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: C2 extra Toop shot (50% ATK); C6 Electro infusion after the Skill
export const Dori: Kit = extendGeneric(data, {
  infusion: { element: 'electro', when: (c) => c.member(c.owner).constellation >= 6 && !!num(c.cond('c6AfterSkill')) },
  hits: [
    { id: 'c2', label: t('C2: Toop shot (50% ATK)', 'C2: выстрел Тупа (50% атаки)'), talent: 'burst', element: 'electro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'c6', label: t('C6: Electro infusion after the Skill', 'C6: электро наделение после навыка'), target: 'self', minConst: 6,
      cond: { id: 'c6AfterSkill', label: t('After the Skill (3s)', 'После навыка (3 с)'), kind: 'toggle', default: true }, value: () => ({}) },
  ],
})
