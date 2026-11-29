// Port of GO libs/gi/sheets/src/Characters/Ganyu/index.tsx.
import data from '../../data/characters/Ganyu.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
// GO dm.charged: auto 8 Frostflake Arrow, 9 Frostflake Bloom (Cryo, Charged); passive1: their CRIT Rate +20%;
// passive2: Cryo DMG +20% for the active character in the Burst field; C1 Cryo RES −15%; C4 DMG +5% per stack (5)
const a1 = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 1 && num(c.cond('A1')) ? { critRate_: scalar(sp, 'passive1', 1) } : {})
const flake = (id: string, en: string, ru: string, i: number): HitDef => ({
  id, label: t(en, ru), talent: 'auto', element: 'cryo', move: 'charged', kind: { type: 'talent', scaling: { atk: A[i] } }, extra: a1,
})

export const Ganyu: Kit = extendGeneric(data, {
  drop: ['auto8', 'auto9'],
  hits: [flake('frostflake', 'Frostflake Arrow', 'Ледяная стрела', 8), flake('bloom', 'Frostflake Arrow Bloom', 'Цветение ледяной стрелы', 9)],
  buffs: [
    { id: 'a1', label: t('A1: Frostflake CRIT Rate +20%', 'A1: шанс крита ледяных стрел +20%'), target: 'self',
      cond: { id: 'A1', label: t('After a Frostflake Arrow (5s)', 'После ледяной стрелы (5 с)'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: Cryo DMG +20% in the Burst field', 'A4: крио урон +20% в поле взрыва'), target: 'active', minAsc: 4,
      cond: { id: 'A4', label: t('Active character in the field', 'Активный в поле'), kind: 'toggle', default: true },
      value: () => ({ cryo_dmg_: scalar(sp, 'passive2', 0) }) },
    { id: 'c1', label: t('C1: Cryo RES −15%', 'C1: крио сопротивление −15%'), target: 'team', minConst: 1,
      cond: { id: 'C1', label: t('Hit by a Charge Level 2 shot', 'Поражён выстрелом 2 ур.'), kind: 'toggle', default: true },
      value: () => ({ cryo_enemyRes_: scalar(sp, 'constellation1', 0) }) },
    { id: 'c4', label: t('C4: DMG +5% per stack in the Burst field', 'C4: урон +5% за стак в поле взрыва'), target: 'team', minConst: 4,
      cond: { id: 'C4', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 5, default: 5 },
      value: (c) => ({ dmg_: 0.05 * Math.min(5, num(c.cond('C4'))) }) },
  ],
})
