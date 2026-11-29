// Port of GO libs/gi/sheets/src/Characters/Dehya/index.tsx (other talent hits from the generic table).
import data from '../../data/characters/Dehya.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 2/3 Fiery Sanctum field DMG (ATK + Max HP); C1 Max HP +20%, Skill DMG + 3.6% Max HP, Burst DMG + 6% Max HP;
// C2 field DMG +50% while Dehya is in it; C6 Burst CRIT Rate +10%, CRIT DMG +15% per stack (4)
const cons = (c: BuffCtx) => c.member(c.owner).constellation

export const Dehya: Kit = extendGeneric(data, {
  drop: ['skill2'],
  hits: [
    { id: 'field', label: t('Fiery Sanctum field DMG', 'Урон поля огненного святилища'), talent: 'skill', element: 'pyro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats, talentLevel }) => at(S[2], talentLevel) * (stats.atk ?? 0) + at(S[3], talentLevel) * (stats.hp ?? 0) },
      extra: (c) => (cons(c) >= 2 && num(c.cond('c2InField')) ? { skill_dmg_: scalar(sp, 'constellation2', 1) } : {}) },
  ],
  buffs: [
    { id: 'c1', label: t('C1: Max HP +20%, Skill/Burst DMG + 3.6%/6% Max HP', 'C1: макс. HP +20%, урон навыка/взрыва + 3,6%/6% макс. HP'), target: 'self', minConst: 1,
      value: (c) => ({ hp_: scalar(sp, 'constellation1', 0), skill_dmgInc: scalar(sp, 'constellation1', 1) * ownerTotal(c, 'hp'), burst_dmgInc: scalar(sp, 'constellation1', 2) * ownerTotal(c, 'hp') }) },
    { id: 'c2', label: t('C2: field DMG +50% while Dehya is in it', 'C2: урон поля +50%, пока Дэхья в нём'), target: 'self', minConst: 2,
      cond: { id: 'c2InField', label: t('Dehya in the field', 'Дэхья в поле'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c6', label: t('C6: Burst CRIT Rate +10%, CRIT DMG +15% per stack', 'C6: шанс крита взрыва +10%, крит. урон +15% за стак'), target: 'self', minConst: 6,
      cond: { id: 'c6CritStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => ({ burst_critRate_: scalar(sp, 'constellation6', 0), burst_critDMG_: Math.min(4, num(c.cond('c6CritStacks'))) * scalar(sp, 'constellation6', 1) }) },
  ],
})
