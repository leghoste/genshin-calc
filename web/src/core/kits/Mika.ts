// Port of GO libs/gi/sheets/src/Characters/Mika/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Mika.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive1 (A1): in Soulwind, the on-field character's Physical DMG +10% per Detector stack (3; A4 +1, C6 +1);
// C6: on-field Physical CRIT DMG +60% in Soulwind
const maxStacks = (c: BuffCtx) => scalar(sp, 'passive1', 1) + (ascensionFor(c.member(c.owner).level) >= 4 ? 1 : 0) + (c.member(c.owner).constellation >= 6 ? 1 : 0)
const soulwind = (c: BuffCtx) => !!num(c.cond('inSoulwind'))

export const Mika: Kit = extendGeneric(data, {
  buffs: [
    { id: 'soulwind', label: t('Soulwind', 'Дух ветра'), target: 'self',
      cond: { id: 'inSoulwind', label: t('On-field character in Soulwind', 'Активный в духе ветра'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a1', label: t('A1: on-field Physical DMG +10% per Detector stack', 'A1: физ. урон активного +10% за стак детектора'), target: 'active', minAsc: 1,
      cond: { id: 'a1DetectorStacks', label: t('Detector stacks', 'Стаки детектора'), kind: 'stacks', max: 5, default: 4 },
      value: (c) => (soulwind(c) ? { physical_dmg_: Math.min(maxStacks(c), num(c.cond('a1DetectorStacks'))) * scalar(sp, 'passive1', 0) } : {}) },
    { id: 'c6', label: t('C6: on-field Physical CRIT DMG +60% in Soulwind', 'C6: физ. крит. урон активного +60% в духе ветра'), target: 'active', minConst: 6,
      value: (c) => (soulwind(c) ? { physical_critDMG_: scalar(sp, 'constellation6', 0) } : {}) },
  ],
})
