// Port of GO libs/gi/sheets/src/Characters/YaeMiko/index.tsx (incl. the Revelation locked passive).
import data from '../../data/characters/YaeMiko.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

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
// Superconduct/Stellar-Conduct happens with Cryo and Electro in the party
const revSc = (c: BuffCtx) => !!num(c.cond('lockRevelation')) && (c.tally.element.cryo ?? 0) >= 1

export const YaeMiko: Kit = extendGeneric(data, {
  drop: ['skill0', 'skill1', 'skill2', 'skill3'],
  hits: [
    sakura(1, (c) => !c2(c)), sakura(2), sakura(3), sakura(4, c2),
    // Revelation: A1 extra lightning (40% ATK; 50% ATK Stellar-Conduct in Radiance) and, after a Superconduct/Stellar-Conduct,
    // an enhanced Sakura bolt (+80% ATK) with an extra 200% ATK Stellar-Conduct hit in Radiance
    { id: 'a1Strike', label: t('A1: extra lightning strike (40% ATK)', 'A1: доп. удар молнии (40% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 0) * (stats.atk ?? 0) },
      enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && !!num(c.cond('lockRevelation')) && !radianceScOn(c) },
    { id: 'a1StrikeSc', label: t('A1: extra lightning strike, Stellar-Conduct (50% ATK)', 'A1: доп. удар молнии, звёздная проводимость (50% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'electro', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) },
      enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && radianceScOn(c) },
    { id: 'sakuraEnhanced', label: t('Enhanced Sakura bolt (lv3, +80% ATK)', 'Усиленный удар сакуры (ур. 3, +80% атаки)'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[2] } },
      extra: (c) => ({ ...skillExtra(c), skill_dmgInc: scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'atk') }), enabled: (c) => revSc(c) },
    { id: 'sakuraSc', label: t('Enhanced Sakura extra hit, Stellar-Conduct (200% ATK)', 'Доп. удар усиленной сакуры, звёздная проводимость (200% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'electro', scaling: ({ stats }) => scalar(sp, 'lockedPassive', 2) * (stats.atk ?? 0) },
      enabled: (c) => revSc(c) && radianceScOn(c) },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'a4', label: t('A4: Sakura DMG +0.15% per EM', 'A4: урон сакуры +0.15% за МС'), target: 'self', minAsc: 4, value: () => ({}) },
    { id: 'c4', label: t('C4: party Electro DMG +20%', 'C4: электро урон отряда +20%'), target: 'team', minConst: 4,
      cond: { id: 'c4', label: t('After a Sakura hit (5s)', 'После попадания сакуры (5 с)'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('c4')) ? { electro_dmg_: scalar(sp, 'constellation4', 0) } : {}) },
  ],
})
