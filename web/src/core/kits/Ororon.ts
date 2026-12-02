// Port of GO libs/gi/sheets/src/Characters/Ororon/index.tsx.
import data from '../../data/characters/Ororon.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 Hypersense hit 160% ATK (Electro, no move bonus; C1 +50%); C2 Electro DMG +8%..+40% in the Burst;
// C6 active character ATK +10% per stack (3), extra Hypersense hits at 200%
const c1 = (c: BuffCtx) => (c.member(c.owner).constellation >= 1 && num(c.cond('c1AfterSkillHit')) ? { dmg_: scalar(sp, 'constellation1', 0) } : {})

export const Ororon: Kit = extendGeneric(data, {
  hits: [
    { id: 'hypersense', label: t('A1: Hypersense (160% ATK)', 'A1: сверхчувство (160% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) }, extra: c1,
      enabled: (c) => ascOf(c.member(c.owner)) >= 1 },
    // C6: the Burst sets off one more hit like Hypersense at 200% of it (gcsim leaves the C1 bonus off this one)
    { id: 'c6Hypersense', label: t('C6: Hypersense from the Burst (200%)', 'C6: сверхчувство от взрыва (200%)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 3) * scalar(sp, 'passive1', 1) * (stats.atk ?? 0) },
      enabled: (c) => ascOf(c.member(c.owner)) >= 1 && c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'c1', label: t('C1: Hypersense DMG +50%', 'C1: урон сверхчувства +50%'), target: 'self', minConst: 1,
      cond: { id: 'c1AfterSkillHit', label: t('After a Spirit Orb hit', 'После попадания сферы'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c2', label: t('C2: Electro DMG during the Burst', 'C2: электро урон во время взрыва'), target: 'self', minConst: 2,
      cond: { id: 'c2BurstHitStack', label: t('Enemies hit', 'Поражено врагов'), kind: 'stacks', max: 4, default: 1 },
      // (a rotation says whether Spiritual Supersense is up at all, c2Active: 9s from the Burst)
      value: (c) => { if (c.cond('c2Active') === false) return {}; const n = Math.min(4, num(c.cond('c2BurstHitStack'))); return { electro_dmg_: n ? scalar(sp, 'constellation2', n) : scalar(sp, 'constellation2', 0) } } },
    { id: 'c6', label: t('C6: active character ATK +10% per stack', 'C6: атака активного +10% за стак'), target: 'active', minConst: 6,
      cond: { id: 'c6Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => ({ atk_: Math.min(3, num(c.cond('c6Stacks'))) * scalar(sp, 'constellation6', 0) }) },
  ],
})
