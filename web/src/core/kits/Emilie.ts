// Port of GO libs/gi/sheets/src/Characters/Emilie/index.tsx.
import data from '../../data/characters/Emilie.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 Cleardew cologne hit 600% ATK (Dendro, no move bonus; C1 +20%); passive2: DMG vs Burning enemies +15% per
// 1000 ATK, max 36%; C1 Skill DMG +20%; C2 Dendro RES −30%
const a4 = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 4 && num(c.cond('a4Burning'))
  ? Math.min(scalar(sp, 'passive2', 1), scalar(sp, 'passive2', 0) * ownerTotal(c, 'atk') / 1000) : 0)

export const Emilie: Kit = extendGeneric(data, {
  hits: [
    { id: 'a1', label: t('A1: Cleardew (600% ATK)', 'A1: чистая роса (600% атаки)'), talent: 'skill', element: 'dendro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 0) * (stats.atk ?? 0) },
      extra: (c) => (c.member(c.owner).constellation >= 1 ? { dmg_: scalar(sp, 'constellation1', 1) } : {}),
      enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
  ],
  buffs: [
    { id: 'a4', label: t('A4: DMG vs Burning enemies from ATK', 'A4: урон по горящим врагам от атаки'), target: 'self',
      cond: { id: 'a4Burning', label: t('Enemy is Burning', 'Враг горит'), kind: 'toggle', default: true },
      value: (c) => ({ dmg_: a4(c) }) },
    { id: 'c1', label: t('C1: Skill DMG +20%', 'C1: урон навыка +20%'), target: 'self', minConst: 1,
      value: () => ({ skill_dmg_: scalar(sp, 'constellation1', 1) }) },
    { id: 'c2', label: t('C2: Dendro RES −30%', 'C2: дендро сопротивление −30%'), target: 'team', minConst: 2,
      cond: { id: 'c2Hit', label: t('Enemy hit by her attacks', 'Враг поражён её атаками'), kind: 'toggle', default: true },
      value: () => ({ dendro_enemyRes_: -scalar(sp, 'constellation2', 0) }) },
  ],
})
