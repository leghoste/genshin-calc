// Port of GO libs/gi/sheets/src/Characters/Layla/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Layla.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill[1] Shooting Star: A4 + 1.5% Max HP, C6 +40%; burst[0] Starlight Slug: C6 +40%; C4 party Normal/Charged DMG
// + 5% of her Max HP after Night Stars are fired
const c6 = (c: BuffCtx) => (c.member(c.owner).constellation >= 6 ? scalar(sp, 'constellation6', 1) : 0)

export const Layla: Kit = extendGeneric(data, {
  drop: ['skill1', 'burst0'],
  hits: [
    { id: 'star', label: t('Shooting Star DMG', 'Урон падающей звезды'), talent: 'skill', element: 'cryo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[1] } },
      extra: (c) => ({ skill_dmg_: c6(c), ...(ascensionFor(c.member(c.owner).level) >= 4 ? { skill_dmgInc: scalar(sp, 'passive2', 0) * ownerTotal(c, 'hp') } : {}) }) },
    { id: 'slug', label: t('Burst: Starlight Slug', 'Взрыв: звёздная пуля'), talent: 'burst', element: 'cryo', move: 'burst',
      kind: { type: 'talent', scaling: { hp: sp.burst[0] } }, extra: (c) => ({ burst_dmg_: c6(c) }) },
  ],
  buffs: [
    { id: 'c4', label: t('C4: party Normal/Charged DMG + 5% of her Max HP', 'C4: урон обычных/заряженных отряда + 5% её макс. HP'), target: 'team', minConst: 4,
      cond: { id: 'c4Active', label: t('Dawn Star active', 'Рассветная звезда активна'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('c4Active')) ? { normal_dmgInc: scalar(sp, 'constellation4', 0) * ownerTotal(c, 'hp'), charged_dmgInc: scalar(sp, 'constellation4', 0) * ownerTotal(c, 'hp') } : {}) },
  ],
})
