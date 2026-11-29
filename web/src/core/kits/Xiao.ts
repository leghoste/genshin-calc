// Port of GO libs/gi/sheets/src/Characters/Xiao/index.tsx.
import data from '../../data/characters/Xiao.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO: in Bane of All Evil, Anemo infusion and Normal/Charged/Plunging DMG + burst[0]; passive1: DMG +5% per stack in the
// Burst (1..5 stacks: 5%..25%); passive2: Skill DMG +15% per stack (3)
const inBurst = (c: BuffCtx) => !!num(c.cond('inBurst'))

export const Xiao: Kit = extendGeneric(data, {
  infusion: { element: 'anemo', when: inBurst },
  buffs: [
    { id: 'burst', label: t('Bane of All Evil: Anemo infusion, Normal/Charged/Plunging DMG bonus', 'Усмиритель зла: анемо наделение, бонус урона обычных/заряженных/в падении'), target: 'self',
      cond: { id: 'inBurst', label: t('In the Burst', 'Во взрыве'), kind: 'toggle', default: true },
      value: (c) => { const v = at(B[0], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])); return { normal_dmg_: v, charged_dmg_: v, plunging_dmg_: v } } },
    { id: 'a1', label: t('A1: DMG +5% per stack in the Burst', 'A1: урон +5% за стак во взрыве'), target: 'self', minAsc: 1,
      cond: { id: 'a1BurstStack', label: t('Stacks (avg over the Burst ~3)', 'Стаки (в среднем за взрыв ~3)'), kind: 'stacks', max: 5, default: 3 },
      value: (c) => (inBurst(c) ? { dmg_: Math.min(5, num(c.cond('a1BurstStack'))) * scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t('A4: Skill DMG +15% per stack', 'A4: урон навыка +15% за стак'), target: 'self', minAsc: 4,
      cond: { id: 'a4SkillStack', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 1 },
      value: (c) => ({ skill_dmg_: Math.min(3, num(c.cond('a4SkillStack'))) * scalar(sp, 'passive2', 1) }) },
  ],
})
