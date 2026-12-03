// Port of GO libs/gi/sheets/src/Characters/Freminet/index.tsx (Normal/Burst hits from the generic table).
import data from '../../data/characters/Freminet.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerCap, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 0 Upward Thrust, 1 Spiritbreath Thorn, 2 Frost (×2 in Stalking mode), 3 Level 0 Pressure, 4/5 Level 1
// Cryo/Physical, 6/7 Level 2, 8/9 Level 3, 10 Level 4 (Physical); Pressure hits: A4 Skill DMG +40% after Shatter, C1 CRIT
// Rate +15%; C4 ATK +9% per stack (2), C6 CRIT DMG +12% per stack (3)
const pressureExtra = (c: BuffCtx): Record<string, number> => {
  const out: Record<string, number> = {}
  if (ascOf(c.member(c.owner)) >= 4 && num(c.cond('a4AfterShatter'))) out.skill_dmg_ = scalar(sp, 'passive2', 0)
  if (c.member(c.owner).constellation >= 1) out.skill_critRate_ = scalar(sp, 'constellation1', 0)
  return out
}
const hit = (id: string, en: string, ru: string, arr: number[], element: 'cryo' | 'physical', pressure = true): HitDef => ({
  id, label: t(en, ru), talent: 'skill', element, move: 'skill', kind: { type: 'talent', scaling: { atk: arr } }, extra: pressure ? pressureExtra : undefined,
})
/** C4/C6 stacks: C4 ATK stacks to 2, C6 CRIT DMG to 3 */
const c4c6 = ownerCap((m) => (m.constellation >= 6 ? 3 : 2))
const stacks = (c: BuffCtx) => c4c6.read(c, 'c4C6Stacks')

export const Freminet: Kit = extendGeneric(data, {
  dropTalents: ['skill'],
  hits: [
    hit('thrust', 'Upward Thrust', 'Восходящий выпад', S[0], 'cryo', false),
    { ...hit('frost', 'Frost DMG', 'Урон инея', S[2], 'cryo', false), special: (c) => (num(c.cond('stalk')) ? 2 : 1) },
    hit('p0', 'Level 0 Shattering Pressure', 'Дробящее давление ур. 0', S[3], 'cryo'),
    hit('p1c', 'Level 1 Pressure (Cryo)', 'Давление ур. 1 (крио)', S[4], 'cryo'), hit('p1p', 'Level 1 Pressure (Physical)', 'Давление ур. 1 (физ.)', S[5], 'physical'),
    hit('p2c', 'Level 2 Pressure (Cryo)', 'Давление ур. 2 (крио)', S[6], 'cryo'), hit('p2p', 'Level 2 Pressure (Physical)', 'Давление ур. 2 (физ.)', S[7], 'physical'),
    hit('p3c', 'Level 3 Pressure (Cryo)', 'Давление ур. 3 (крио)', S[8], 'cryo'), hit('p3p', 'Level 3 Pressure (Physical)', 'Давление ур. 3 (физ.)', S[9], 'physical'),
    hit('p4', 'Level 4 Pressure (Physical)', 'Давление ур. 4 (физ.)', S[10], 'physical'),
    hit('thorn', 'Spiritbreath Thorn', 'Игла дыхания душ', S[1], 'cryo', false),
  ],
  buffs: [
    { id: 'stalk', label: t('Stalking mode (Burst): Frost DMG ×2', 'Режим преследования (взрыв): урон инея ×2'), target: 'self',
      cond: { id: 'stalk', label: t('In Stalking mode', 'В режиме преследования'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: Shattering Pressure DMG +40% after Shatter', 'A4: урон давления +40% после раскола'), target: 'self', minAsc: 4,
      cond: { id: 'a4AfterShatter', label: t('After a Shatter (5s)', 'После раскола (5 с)'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c4c6', label: t('C4/C6: ATK +9% per stack (2), CRIT DMG +12% per stack (3)', 'C4/C6: атака +9% за стак (2), крит. урон +12% за стак (3)'), target: 'self', minConst: 4,
      cond: { id: 'c4C6Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, maxFor: c4c6.maxFor, defaultFor: c4c6.maxFor },
      value: (c) => {
        const out: Record<string, number> = { atk_: Math.min(2, stacks(c)) * scalar(sp, 'constellation4', 0) }
        if (c.member(c.owner).constellation >= 6) out.critDMG_ = Math.min(3, stacks(c)) * scalar(sp, 'constellation6', 0)
        return out
      } },
  ],
})
