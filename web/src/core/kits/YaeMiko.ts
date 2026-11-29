// Port of GO libs/gi/sheets/src/Characters/YaeMiko/index.tsx (without the Hexerei "Revelation" locked passive).
import data from '../../data/characters/YaeMiko.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 0..3 Sesshou Sakura level 1..4 (level 1 below C2, level 4 from C2); passive2: Skill DMG +0.15% per EM;
// C4 party Electro DMG +20% after a Sakura hit; C6 Sakura ignores 60% DEF
const skillExtra = (c: BuffCtx): Record<string, number> => {
  const out: Record<string, number> = {}
  if (ascensionFor(c.member(c.owner).level) >= 4) out.skill_dmg_ = scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas')
  if (c.member(c.owner).constellation >= 6) out.enemyDefIgn_ = scalar(sp, 'constellation6', 0)
  return out
}
const sakura = (lv: number, enabled?: HitDef['enabled']): HitDef => ({
  id: `sakura${lv}`, label: t(`Sesshou Sakura level ${lv}`, `Сэссё сакура, уровень ${lv}`), talent: 'skill', element: 'electro', move: 'skill',
  kind: { type: 'talent', scaling: { atk: S[lv - 1] } }, extra: skillExtra, enabled,
})
const c2 = (c: BuffCtx) => c.member(c.owner).constellation >= 2

export const YaeMiko: Kit = extendGeneric(data, {
  drop: ['skill0', 'skill1', 'skill2', 'skill3'],
  hits: [sakura(1, (c) => !c2(c)), sakura(2), sakura(3), sakura(4, c2)],
  buffs: [
    { id: 'a4', label: t('A4: Sakura DMG +0.15% per EM', 'A4: урон сакуры +0.15% за МС'), target: 'self', minAsc: 4, value: () => ({}) },
    { id: 'c4', label: t('C4: party Electro DMG +20%', 'C4: электро урон отряда +20%'), target: 'team', minConst: 4,
      cond: { id: 'c4', label: t('After a Sakura hit (5s)', 'После попадания сакуры (5 с)'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('c4')) ? { electro_dmg_: scalar(sp, 'constellation4', 0) } : {}) },
  ],
})
