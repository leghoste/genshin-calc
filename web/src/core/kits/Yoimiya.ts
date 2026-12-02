// Port of GO libs/gi/sheets/src/Characters/Yoimiya/index.tsx.
import data from '../../data/characters/Yoimiya.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.normal auto 0 (×2), 1, 2, 3 (×2), 4; auto 7 Kindling Arrow; dm.skill[3] Normal Attack multiplier in Niwabi Fire-Dance
// (Pyro); dm.burst: 0 DMG, 1 Aurous Blaze explosion. passive1: Pyro DMG +2% per stack (10) in the Skill; passive2: others ATK
// +10% +1% per A1 stack during the Burst; C1 ATK +20%; C2 Pyro DMG +25%; C6 extra arrow 60% of the Normal
const inSkill = (c: BuffCtx) => !!num(c.cond('skill'))
const stacks = (c: BuffCtx) => Math.min(10, Math.max(0, num(c.cond('a1'))))
const lv = (c: BuffCtx) => hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
const fire = (n: number, i: number, each: boolean, factor = 1, enabled?: HitDef['enabled']): HitDef => ({
  id: `${factor === 1 ? 'fire' : 'c6'}N${n}`,
  label: t(`${factor === 1 ? 'Niwabi' : 'C6: extra arrow'} N${n}${each && factor === 1 ? ' (each)' : ''}`, `${factor === 1 ? 'Ниваби' : 'C6: доп. стрела'}: обычная ${n}${each && factor === 1 ? ' (каждая)' : ''}`),
  talent: 'auto', element: 'pyro', move: 'normal', kind: { type: 'talent', scaling: { atk: A[i] } },
  // (the C6 arrow is one arrow of 60% of the whole attack: both arrows of a two-arrow Normal)
  special: (c) => at(S[3], lv(c)) * factor * (factor !== 1 && each ? 2 : 1), enabled: enabled ?? inSkill,
})
const c6on = (c: BuffCtx) => inSkill(c) && c.member(c.owner).constellation >= 6
const c6 = scalar(sp, 'constellation6', 1)

export const Yoimiya: Kit = extendGeneric(data, {
  drop: ['auto7'],
  dropTalents: ['skill', 'burst'],
  hits: [
    fire(1, 0, true), fire(2, 1, false), fire(3, 2, false), fire(4, 3, true), fire(5, 4, false),
    fire(1, 0, true, c6, c6on), fire(2, 1, false, c6, c6on), fire(3, 2, false, c6, c6on), fire(4, 3, true, c6, c6on), fire(5, 4, false, c6, c6on),
    { id: 'kindling', label: t('Kindling Arrow', 'Стрела-огонёк'), talent: 'auto', element: 'pyro', move: 'charged', kind: { type: 'talent', scaling: { atk: A[7] } } },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'blaze', label: t('Aurous Blaze explosion', 'Взрыв Золотого пламени'), talent: 'burst', element: 'pyro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'skill', label: t('Niwabi Fire-Dance', 'Танец огня Ниваби'), target: 'self',
      cond: { id: 'skill', label: t('In Niwabi Fire-Dance', 'В танце огня'), kind: 'toggle', default: true }, value: () => ({}) },
    // A1 stacks are gained during the Skill but each lasts 3s, so they still count for hits right after it ends (game
    // text; gcsim keeps yoimiya-a1 on her Burst after Niwabi Fire-Dance). GO shows them only inside the Skill.
    { id: 'a1', label: t('A1: Pyro DMG +2% per stack (gained in the Skill)', 'A1: пиро урон +2% за стак (набираются в навыке)'), target: 'self',
      cond: { id: 'a1', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 10, default: 10 },
      value: (c) => (ascOf(c.member(c.owner)) >= 1 ? { pyro_dmg_: stacks(c) * scalar(sp, 'passive1', 0) } : {}) },
    { id: 'a4', label: t('A4: others ATK +10% (+1% per A1 stack) during the Burst', 'A4: атака союзникам +10% (+1% за стак A1) во время взрыва'), target: 'others', minAsc: 4,
      cond: { id: 'burst', label: t('Aurous Blaze active', 'Золотое пламя активно'), kind: 'toggle', default: true },
      value: (c) => ({ atk_: scalar(sp, 'passive2', 0) + scalar(sp, 'passive2', 1) * stacks(c) }) },
    { id: 'c1', label: t('C1: ATK +20%', 'C1: атака +20%'), target: 'self', minConst: 1,
      cond: { id: 'c1', label: t('Aurous Blaze enemy defeated', 'Побеждён враг с Золотым пламенем'), kind: 'toggle', default: true },
      value: () => ({ atk_: scalar(sp, 'constellation1', 1) }) },
    { id: 'c2', label: t('C2: Pyro DMG +25%', 'C2: пиро урон +25%'), target: 'self', minConst: 2,
      cond: { id: 'c2', label: t('Pyro CRIT hit', 'Пиро крит'), kind: 'toggle', default: true },
      value: () => ({ pyro_dmg_: scalar(sp, 'constellation2', 0) }) },
  ],
})
