// Port of GO libs/gi/sheets/src/Characters/Albedo/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Albedo.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { HEXEREI } from '../engine/aggregate'
import { extendGeneric, num, ownerTotal, scalar, t, hexereiOn, HEXEREI_TOGGLE, moveDmg, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 Transient Blossom DMG +25% vs enemies below 50% HP; passive2 party EM +125 after the Burst;
// C2 Burst (and Fatal Blossom) +30% DEF per Fatal Reckoning stack (4); C4 Plunging DMG +30% in the field;
// C6 DMG +17% while shielded in the field (not in this GO version's data: skipped)
const blossomA1 = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 1 && num(c.cond('p1EnemyHp')) ? { skill_dmg_: scalar(sp, 'passive1', 1) } : {})

export const Albedo: Kit = extendGeneric(data, {
  drop: ['skill1'],
  hits: [
    { id: 'blossom', label: t('Transient Blossom', 'Мимолётный цветок'), talent: 'skill', element: 'geo', move: 'skill',
      kind: { type: 'talent', scaling: { def: sp.skill[1] } }, extra: blossomA1 },
  ],
  buffs: [
    { id: 'a1', label: t('A1: Transient Blossom +25% vs enemies below 50% HP', 'A1: цветок +25% по врагам с HP < 50%'), target: 'self', minAsc: 1,
      cond: { id: 'p1EnemyHp', label: t('Enemy HP below 50%', 'HP врага < 50%'), kind: 'toggle', default: false }, value: () => ({}) },
    { id: 'a4', label: t('A4: party EM +125 after the Burst', 'A4: МС отряда +125 после взрыва'), target: 'team', minAsc: 4,
      cond: { id: 'burstUsed', label: t('After the Burst (10s)', 'После взрыва (10 с)'), kind: 'toggle', default: true },
      value: () => ({ eleMas: scalar(sp, 'passive2', 0) }) },
    { id: 'c2', label: t('C2: Burst DMG +30% DEF per stack', 'C2: урон взрыва +30% защиты за стак'), target: 'self', minConst: 2,
      cond: { id: 'c2Stacks', label: t('Fatal Reckoning stacks', 'Стаки рокового счёта'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => ({ burst_dmgInc: Math.min(4, num(c.cond('c2Stacks'))) * scalar(sp, 'constellation2', 0) * ownerTotal(c, 'def') }) },
    { id: 'c4', label: t('C4: Plunging DMG +30% in the field', 'C4: урон в падении +30% в поле'), target: 'active', minConst: 4,
      cond: { id: 'skillInField', label: t('Active character in the Skill field', 'Активный в поле навыка'), kind: 'toggle', default: true },
      value: () => ({ plunging_dmg_: scalar(sp, 'constellation4', 0) }) },
    HEXEREI_TOGGLE,
    { id: 'hexSolar', label: t('Hexerei: party DMG +4% per 1000 DEF (max 12%) after a Solar Isotoma', 'Хексерай: урон отряда +4% за 1000 защиты (макс. 12%) после солнечной изотомы'), target: 'team',
      cond: { id: 'lockCreateSolar', label: t('After the Skill (20s)', 'После навыка (20 с)'), kind: 'toggle', default: true },
      value: (c) => (hexereiOn(c) ? moveDmg(Math.min(scalar(sp, 'lockedPassive', 1), scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'def') / 1000)) : {}) },
    { id: 'hexSilver', label: t('Hexerei: Hexerei DMG +10% per 1000 DEF (max 30%) after a Silver Isotoma', 'Хексерай: урон хексерай +10% за 1000 защиты (макс. 30%) после серебряной изотомы'), target: 'team',
      cond: { id: 'lockCreateSilver', label: t('Silver Isotoma created (20s)', 'Создана серебряная изотома (20 с)'), kind: 'toggle', default: false },
      value: (c) => (hexereiOn(c) && HEXEREI.has(c.team.members[c.target].key) ? moveDmg(Math.min(scalar(sp, 'lockedPassive', 3), scalar(sp, 'lockedPassive', 2) * ownerTotal(c, 'def') / 1000)) : {}) },
  ],
})
