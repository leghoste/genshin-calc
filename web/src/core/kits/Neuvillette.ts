// Port of GO libs/gi/sheets/src/Characters/Neuvillette/index.tsx.
import data from '../../data/characters/Neuvillette.json'
import { getCharacter } from '../engine/registry'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
// GO dm.charged.judgmentDmg = auto[4] (Max HP); dm.skill: 0 skill (HP), 1 thorn (ATK); dm.burst: 0 skill (HP), 1 waterfall (HP)
const stacks = (c: BuffCtx) => Math.min(3, Math.max(0, num(c.cond('a1Stacks'))))
/** A1: Equitable Judgment ×1.1 / 1.25 / 1.6 for 1/2/3 Draconic Majesty stacks. */
const a1Mult = (c: BuffCtx) => {
  const n = stacks(c)
  if (ascensionFor(c.member(c.owner).level) < 1 || n === 0) return 1
  return 1 + scalar(sp, 'passive1', n - 1)
}
const c2CD = (c: BuffCtx): Record<string, number> =>
  c.member(c.owner).constellation >= 2 ? { charged_critDMG_: stacks(c) * scalar(sp, 'constellation2', 0) } : {}

export const Neuvillette: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'judgment', label: t('Charged: Equitable Judgment (per tick)', 'Заряженная: Справедливый приговор (тик)'), talent: 'auto', element: 'hydro', move: 'charged',
      kind: { type: 'talent', scaling: { hp: A[4] } }, special: a1Mult, extra: c2CD },
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { hp: S[0] } } },
    { id: 'thorn', label: t('Spiritbreath Thorn', 'Шип духовного дыхания'), talent: 'skill', element: 'hydro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } } },
    { id: 'burst', label: t('Burst DMG', 'Урон взрыва'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[0] } } },
    { id: 'waterfall', label: t('Burst: waterfall', 'Взрыв: водопад'), talent: 'burst', element: 'hydro', move: 'burst', kind: { type: 'talent', scaling: { hp: B[1] } } },
    { id: 'c6', label: t('C6: current (per hit)', 'C6: поток (за удар)'), talent: 'auto', element: 'hydro', move: 'charged',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 0) * (stats.hp ?? 0) }, special: a1Mult, extra: c2CD,
      enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Draconic Majesty stacks', 'A1: стаки Драконьего величия'), target: 'self',
      // default: one stack per kind of Hydro reaction the party can trigger (Vaporize, Frozen, Electro-Charged, Bloom,
      // Hydro Swirl, Hydro Crystallize; game text), at most 3
      cond: { id: 'a1Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3,
        defaultFor: (team) => Math.min(3, new Set(team.members.map((m) => getCharacter(m.key).element).filter((e) => ['pyro', 'cryo', 'electro', 'dendro', 'anemo', 'geo'].includes(e))).size) },
      value: () => ({}) },
    {
      // A4: +0.6% Hydro DMG per 1% HP above 30%, max 30%
      id: 'a4', label: t('A4: Hydro DMG from HP above 30%', 'A4: гидро урон от HP выше 30%'), target: 'self', minAsc: 4,
      cond: { id: 'a4Hp', label: t('HP % above 30%', 'Процент HP выше 30%'), kind: 'stacks', max: 50, default: 50 },
      value: (c) => ({ hydro_dmg_: Math.min(num(c.cond('a4Hp')) * scalar(sp, 'passive2', 2) / 100, 0.3) }),
    },
  ],
})
