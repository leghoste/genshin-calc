// Port of GO libs/gi/sheets/src/Characters/Kinich/index.tsx.
import data from '../../data/characters/Kinich.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0 Loop Shot, 1 Scalespiker Cannon; dm.burst: 0 skill DMG, 1 Dragon Breath laser
// passive2[1] cannon +320% ATK per stack (2 max); C1 cannon CRIT DMG +100%; C2 Dendro RES −30%, first cannon +100%; C4 burst +70%; C6 extra 700% ATK
const cannonExtra = (c: BuffCtx): Record<string, number> => {
  const m = c.member(c.owner)
  const out: Record<string, number> = {}
  const n = Math.min(2, Math.max(0, num(c.cond('a4Stacks'))))
  if (ascensionFor(m.level) >= 4 && n) out.skill_dmgInc = n * scalar(sp, 'passive2', 1) * ownerTotal(c, 'atk')
  if (m.constellation >= 1) out.skill_critDMG_ = scalar(sp, 'constellation1', 2)
  if (m.constellation >= 2 && num(c.cond('c2FirstHit'))) out.skill_dmg_ = scalar(sp, 'constellation2', 2)
  return out
}

export const Kinich: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'loop', label: t('Skill: Loop Shot', 'Навык: петлевой выстрел'), talent: 'skill', element: 'dendro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    { id: 'cannon', label: t('Skill: Scalespiker Cannon', 'Навык: пушка Чешуйчатый шип'), talent: 'skill', element: 'dendro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } }, extra: cannonExtra },
    { id: 'c6', label: t('C6: extra Scalespiker Cannon (700% ATK)', 'C6: доп. выстрел пушки (700% атаки)'), talent: 'skill', element: 'dendro', move: 'skill',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation6', 0) * (stats.atk ?? 0) }, extra: cannonExtra,
      enabled: (c) => c.member(c.owner).constellation >= 6 },
    { id: 'burstSkill', label: t('Burst: skill DMG', 'Взрыв: урон навыка'), talent: 'burst', element: 'dendro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'laser', label: t('Burst: Dragon Breath', 'Взрыв: дыхание дракона'), talent: 'burst', element: 'dendro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Hail to the Almighty Dragonlord stacks', 'A4: стаки Слава всемогущему повелителю драконов'), target: 'self',
      cond: { id: 'a4Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 2, default: 2 }, value: () => ({}) },
    { id: 'c2', label: t('C2: Dendro RES −30%', 'C2: дендро сопротивление −30%'), target: 'team', minConst: 2,
      cond: { id: 'c2Hit', label: t('Enemy hit by the cannon', 'Враг поражён пушкой'), kind: 'toggle', default: true },
      value: () => ({ dendro_enemyRes_: -scalar(sp, 'constellation2', 0) }) },
    { id: 'c2first', label: t('C2: first cannon DMG +100%', 'C2: первый выстрел пушки +100%'), target: 'self', minConst: 2,
      cond: { id: 'c2FirstHit', label: t('First cannon after the Skill', 'Первый выстрел после навыка'), kind: 'toggle', default: false }, value: () => ({}) },
    { id: 'c4', label: t('C4: Burst DMG +70%', 'C4: урон взрыва +70%'), target: 'self', minConst: 4, value: () => ({ burst_dmg_: scalar(sp, 'constellation4', 2) }) },
  ],
})
