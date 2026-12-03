// Port of GO libs/gi/sheets/src/Characters/Lohen/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Lohen.json'
import type { BuffCtx, HitDef, Kit, Move } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, HEXEREI_TOGGLE, hexereiOn, ownerCap, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0..5 Masterstroke N1, N2, N3 (×3), N4, N5 (2 hits), 6 Charged, 8..10 plunges — Cryo Normal/Charged/Plunging
// DMG on the Skill talent; 16 Etched Into Bone and Soul, ×(1 + 0.4% per Will consumed); burst[0] ×(1 + 0.4% per Will);
// Will up to 100 (C1: 300). passive2 (A4): Lohen ATK +15%, teammates ATK +15%; Hexerei (2+ Hexerei): Normal/Charged DMG +40%;
// A0 High Spirits: Skill talent +1; C2: teammates EM +200, extra 500% ATK Cryo hit; C6: Etch CRIT DMG +175%, Burst CRIT DMG +175%
const cons = (c: BuffCtx) => c.member(c.owner).constellation
/** Will to Win that can be consumed: 100, C1 raises it to 300 */
const willCap = ownerCap((m) => (m.constellation >= 1 ? 300 : 100))
const will = (c: BuffCtx) => willCap.read(c, 'willConsumed')
const stroke = (id: string, en: string, ru: string, arr: number[], move: Move): HitDef => ({
  id, label: t(`Masterstroke ${en}`, `Мастерский удар: ${ru}`), talent: 'skill', element: 'cryo', move, kind: { type: 'talent', scaling: { atk: arr } },
})

export const Lohen: Kit = extendGeneric(data, {
  drop: ['skill0', 'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill7', 'skill8', 'skill8_1', 'skill10', 'burst0'],
  hits: [
    stroke('msN1', 'N1', 'обычная 1', S[0], 'normal'), stroke('msN2', 'N2', 'обычная 2', S[1], 'normal'),
    stroke('msN3', 'N3 (each of 3)', 'обычная 3 (каждый из 3)', S[2], 'normal'), stroke('msN4', 'N4', 'обычная 4', S[3], 'normal'),
    stroke('msN5a', 'N5 (1)', 'обычная 5 (1)', S[4], 'normal'), stroke('msN5b', 'N5 (2)', 'обычная 5 (2)', S[5], 'normal'),
    stroke('msCA', 'Charged Attack', 'заряженная атака', S[6], 'charged'),
    stroke('msPlunge', 'Plunge DMG', 'урон в падении', S[8], 'plunging'), stroke('msLow', 'Low Plunge', 'низкий удар', S[9], 'plunging'),
    stroke('msHigh', 'High Plunge', 'высокий удар', S[10], 'plunging'),
    { id: 'etch', label: t('Etched Into Bone and Soul (each of 4)', 'Высечено в костях и душе (каждый из 4)'), talent: 'skill', element: 'cryo', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[16] } }, special: (c) => 1 + scalar(sp, 'skill', 17) * will(c),
      extra: (c) => (cons(c) >= 6 ? { critDMG_: scalar(sp, 'constellation6', 1) } : {}) },
    { id: 'burst', label: t('Burst DMG (each of 6)', 'Урон взрыва (каждый из 6)'), talent: 'burst', element: 'cryo', move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[0] } }, special: (c) => 1 + scalar(sp, 'burst', 1) * will(c) },
    { id: 'c2', label: t('C2: extra Cryo hit (500% ATK)', 'C2: доп. крио удар (500% атаки)'), talent: 'skill', element: 'cryo', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) }, enabled: (c) => cons(c) >= 2 },
  ],
  buffs: [
    { id: 'will', label: t('Will to Win consumed', 'Потрачено воли к победе'), target: 'self',
      cond: { id: 'willConsumed', label: t('Will', 'Воля'), kind: 'stacks', max: 300, maxFor: willCap.maxFor, defaultFor: willCap.maxFor }, value: () => ({}) },
    { id: 'a0', label: t('A0 High Spirits: Skill talent +1', 'A0: приподнятый дух: уровень навыка +1'), target: 'self',
      // game text: for 9s (often 15s) after the Skill, so it covers most of Masterstroke
      cond: { id: 'a0HighSpirits', label: t('High Spirits (after the Skill)', 'Приподнятый дух (после навыка)'), kind: 'toggle', default: true }, value: () => ({ skillBoost: 1 }) },
    { id: 'a4self', label: t('A4: ATK +15%', 'A4: атака +15%'), target: 'self', minAsc: 4,
      cond: { id: 'a4MasterCryo', label: t('After Masterstroke Cryo hits (8s)', 'После крио ударов мастерства (8 с)'), kind: 'toggle', default: true },
      value: (c) => (ascOf(c.member(c.owner)) >= 4 ? { atk_: scalar(sp, 'passive2', 1) } : {}) },
    { id: 'a4team', label: t('A4: teammates ATK +15%', 'A4: атака союзников +15%'), target: 'others', minAsc: 4,
      cond: { id: 'a4MasterCryo', label: t('After Masterstroke Cryo hits (8s)', 'После крио ударов мастерства (8 с)'), kind: 'toggle', default: true },
      value: (c) => (ascOf(c.member(c.owner)) >= 4 ? { atk_: scalar(sp, 'passive2', 0) } : {}) },
    HEXEREI_TOGGLE,
    { id: 'hexBuff', label: t('Hexerei: Normal/Charged DMG +40%', 'Ведьмовство: урон обычных/заряженных +40%'), target: 'self',
      cond: { id: 'lockBuff', label: t('Will at 50+ (6s)', 'Воля 50+ (6 с)'), kind: 'toggle', default: true },
      value: (c) => (hexereiOn(c) ? { normal_dmg_: scalar(sp, 'lockedPassive', 1), charged_dmg_: scalar(sp, 'lockedPassive', 1) } : {}) },
    { id: 'c2', label: t('C2: teammates EM +200', 'C2: МС союзников +200'), target: 'others', minConst: 2,
      cond: { id: 'c2Blade', label: t('After the extra hit (8s)', 'После доп. удара (8 с)'), kind: 'toggle', default: true }, value: () => ({ eleMas: scalar(sp, 'constellation2', 1) }) },
    { id: 'c6', label: t('C6: Burst CRIT DMG +175%', 'C6: крит. урон взрыва +175%'), target: 'self', minConst: 6,
      cond: { id: 'c6BurstMaster', label: t('Burst empowered', 'Взрыв усилен'), kind: 'toggle', default: true }, value: () => ({ burst_critDMG_: scalar(sp, 'constellation6', 1) }) },
  ],
})
