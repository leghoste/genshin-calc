// Port of GO libs/gi/sheets/src/Characters/YaeMiko/index.tsx (incl. the Revelation locked passive).
import data from '../../data/characters/YaeMiko.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerTotal, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 0..3 Sesshou Sakura level 1..4 (level 1 below C2, level 4 from C2); passive2: Skill DMG +0.15% per EM;
// C4 party Electro DMG +20% after a Sakura hit; C6 Sakura ignores 60% DEF
const skillExtra = (c: BuffCtx): Record<string, number> => {
  const out: Record<string, number> = {}
  if (ascOf(c.member(c.owner)) >= 4) out.skill_dmg_ = scalar(sp, 'passive2', 0) * ownerTotal(c, 'eleMas')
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
      enabled: (c) => ascOf(c.member(c.owner)) >= 1 && !!num(c.cond('lockRevelation')) && !radianceScOn(c) },
    { id: 'a1StrikeSc', label: t('A1: extra lightning strike, Stellar-Conduct (50% ATK)', 'A1: доп. удар молнии, Звёздный проводник (50% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'electro', scaling: ({ stats }) => scalar(sp, 'passive1', 1) * (stats.atk ?? 0) },
      enabled: (c) => ascOf(c.member(c.owner)) >= 1 && radianceScOn(c) },
    // (the bolt of whatever level the Sakura has)
    ...[1, 2, 3, 4].map((lv): HitDef => ({ id: lv === 3 ? 'sakuraEnhanced' : `sakuraEnhanced${lv}`, label: t(`Enhanced Sakura bolt (lv${lv}, +80% ATK)`, `Усиленный удар сакуры (ур. ${lv}, +80% атаки)`), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[lv - 1] } },
      extra: (c) => ({ ...skillExtra(c), skill_dmgInc: scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'atk') }), enabled: (c) => revSc(c) && (lv === 1 ? !c2(c) : lv === 4 ? c2(c) : true) })),
    { id: 'sakuraSc', label: t('Enhanced Sakura extra hit, Stellar-Conduct (200% ATK)', 'Доп. удар усиленной сакуры, Звёздный проводник (200% атаки)'), talent: 'skill', element: 'electro', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'electro', scaling: ({ stats }) => scalar(sp, 'lockedPassive', 2) * (stats.atk ?? 0) },
      enabled: (c) => revSc(c) && radianceScOn(c) },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'a4', label: t('A4: Sakura DMG +0.15% per EM', 'A4: урон сакуры +0.15% за МС'), target: 'self', minAsc: 4, value: () => ({}) },
    // Revelation adds to the constellations (the game's parameters constellation1[1..2], constellation2[3..6],
    // constellation4[4], constellation6[1]; gcsim cons.go): C1 party Electro and Stellar-Conduct DMG +50% for 10s after her
    // Superconduct or Stellar-Conduct, C2 EM by the Sakura's level for her and the active character, C4 Burst DMG
    // +100%, C6 Stellar-Conduct CRIT DMG +200%
    { id: 'c1rev', label: t('C1 (Witch’s Revelation): party Electro and Stellar-Conduct DMG +50%', 'C1 (Пророчество ведьмы): урон электро и Звёздного проводника отряда +50%'), target: 'team', minConst: 1,
      cond: { id: 'c1AfterConduct', label: t('After her Superconduct or Stellar-Conduct (10s)', 'После её Сверхпроводника или Звёздного проводника (10 с)'), kind: 'toggle', default: true },
      // (her Superconduct or Stellar-Conduct, or her Stellar-Conduct DMG: Cryo in the party either way)
      value: (c) => (revSc(c) && num(c.cond('c1AfterConduct')) ? { electro_dmg_: scalar(sp, 'constellation1', 1), stellarconduct_dmg_: scalar(sp, 'constellation1', 1) } : {}) },
    { id: 'c2rev', label: t('C2 (Witch’s Revelation): EM by Sakura level (her and the active character)', 'C2 (Пророчество ведьмы): МС по уровню сакуры (ей и активному)'), target: 'team', minConst: 2,
      cond: { id: 'c2SakuraLevel', label: t('Sesshou Sakura level on the field', 'Уровень сакуры на поле'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => { const lv = Math.min(4, num(c.cond('c2SakuraLevel'))); return num(c.cond('lockRevelation')) && lv && (c.target === c.owner || c.target === c.team.active) ? { eleMas: scalar(sp, 'constellation2', 2 + lv) } : {} } },
    { id: 'c4rev', label: t('C4 (Witch’s Revelation): Burst DMG +100%', 'C4 (Пророчество ведьмы): урон взрыва +100%'), target: 'self', minConst: 4,
      value: (c) => (num(c.cond('lockRevelation')) ? { burst_dmg_: scalar(sp, 'constellation4', 4) } : {}) },
    { id: 'c6rev', label: t('C6 (Witch’s Revelation): Stellar-Conduct CRIT DMG +200%', 'C6 (Пророчество ведьмы): крит. урон Звёздного проводника +200%'), target: 'self', minConst: 6,
      value: (c) => (num(c.cond('lockRevelation')) ? { stellarconduct_critDMG_: scalar(sp, 'constellation6', 1) } : {}) },
    { id: 'c4', label: t('C4: party Electro DMG +20%', 'C4: электро урон отряда +20%'), target: 'team', minConst: 4,
      cond: { id: 'c4', label: t('After a Sakura hit (5s)', 'После попадания сакуры (5 с)'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('c4')) ? { electro_dmg_: scalar(sp, 'constellation4', 0) } : {}) },
  ],
})
