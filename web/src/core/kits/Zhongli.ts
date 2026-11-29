// Port of GO libs/gi/sheets/src/Characters/Zhongli/index.tsx.
import data from '../../data/characters/Zhongli.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dm.skill: 0 Stone Stele, 1 Resonance, 3 Hold; skill[5]... shield RES −20% for all elements (skill.enemyRes_);
// passive2: Normal/Charged/Plunging +1.39% Max HP, Skill +1.9% Max HP, Burst +33% Max HP (flat DMG)
const a4 = (c: BuffCtx, i: number) => (ascensionFor(c.member(c.owner).level) >= 4 ? scalar(sp, 'passive2', i) * ownerTotal(c, 'hp') : 0)
const ELEMENTS = ['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro', 'physical'] as const

export const Zhongli: Kit = extendGeneric(data, {
  drop: ['skill0', 'skill0_1'],
  hits: [
    { id: 'stele', label: t('Stone Stele DMG', 'Урон каменной стелы'), talent: 'skill', element: 'geo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    { id: 'resonance', label: t('Stele Resonance DMG', 'Урон резонанса стелы'), talent: 'skill', element: 'geo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } } },
  ],
  buffs: [
    { id: 'a4', label: t('A4: DMG bonus from Max HP', 'A4: бонус урона от макс. HP'), target: 'self',
      value: (c) => { const n = a4(c, 0); return { normal_dmgInc: n, charged_dmgInc: n, plunging_dmgInc: n, skill_dmgInc: a4(c, 1), burst_dmgInc: a4(c, 2) } } },
    { id: 'shield', label: t('Jade Shield: all RES −20%', 'Нефритовый щит: все сопротивления −20%'), target: 'team',
      cond: { id: 'skill', label: t('Enemy near the shield', 'Враг рядом со щитом'), kind: 'toggle', default: true },
      value: () => Object.fromEntries(ELEMENTS.map((e) => [`${e}_enemyRes_`, -0.2])) },
  ],
})
