// Port of GO libs/gi/sheets/src/Characters/Furina/index.tsx (Ousia and salon parts; C6 Pneuma/Ousia
// normal attack bonuses included as one toggle).
import data from '../../data/characters/Furina.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, num, ownerTotal, scalar, t, talentLevelOf, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'burst', c5: 'skill' } as const
// GO dm.skill: 0 bubble, 2 Usher, 3 Chevalmarin, 4 Crabaletta; dm.burst: 0 DMG, 3 max Fanfare, 4 DMG per Fanfare
const memberMult = (c: BuffCtx) => 1 + 0.1 * Math.min(4, Math.max(0, num(c.cond('skillHpConsumeStacks'))))
const memberExtra = (c: BuffCtx): Record<string, number> => {
  if (ascensionFor(c.member(c.owner).level) < 4) return {}
  return { skill_dmg_: Math.min(scalar(sp, 'passive2', 0) * ownerTotal(c, 'hp') / 1000, scalar(sp, 'passive2', 1)) }
}
const member = (i: number, id: string, en: string, ru: string): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element: 'hydro', move: 'skill',
  kind: { type: 'talent', scaling: { hp: S[i] } }, extra: memberExtra, special: memberMult,
})
const fanfareCap = (c: BuffCtx) => scalar(sp, 'burst', 3) + (c.member(c.owner).constellation >= 1 ? scalar(sp, 'constellation1', 1) : 0)

export const Furina: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'bubble', label: t('Skill: Ousia Bubble', 'Навык: пузырь усии'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { hp: S[0] } } },
    member(2, 'usher', 'Gentilhomme Usher', 'Господин Ашер'),
    member(3, 'cheval', 'Surintendante Chevalmarin', 'Шевальмарин'),
    member(4, 'crab', 'Mademoiselle Crabaletta', 'Мадемуазель Крабалетта'),
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[0] } } },
  ],
  buffs: [
    { id: 'hpConsumed', label: t('Party members whose HP was consumed', 'Членов отряда, у которых забрано HP'), target: 'self',
      cond: { id: 'skillHpConsumeStacks', label: t('Members', 'Членов'), kind: 'stacks', max: 4, default: 4 }, value: () => ({}) },
    {
      id: 'fanfare', label: t('Universal Revelry: DMG per Fanfare', 'Всеобщее ликование: урон за фанфары'), target: 'team',
      cond: { id: 'burstFanfare', label: t('Fanfare points', 'Очки фанфар'), kind: 'stacks', max: 400, default: 300 },
      value: (c) => {
        const fan = Math.min(num(c.cond('burstFanfare')), fanfareCap(c))
        return { dmg_: fan * at(B[4], talentLevelOf(c.member(c.owner), boosts, 'burst')) }
      },
    },
    {
      id: 'c2', label: t('C2: Max HP from Fanfare over the cap', 'C2: макс. HP от фанфар сверх лимита'), target: 'self', minConst: 2,
      cond: { id: 'c2Overstack', label: t('Fanfare over the cap', 'Фанфары сверх лимита'), kind: 'stacks', max: 400, default: 400 },
      value: (c) => ({ hp_: Math.min(num(c.cond('c2Overstack')), scalar(sp, 'constellation2', 2)) * scalar(sp, 'constellation2', 1) }),
    },
  ],
})
