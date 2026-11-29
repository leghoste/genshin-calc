// Port of GO libs/gi/sheets/src/Characters/Ineffa/index.tsx: talent rows from the generic kit, plus
// passives and constellations below.
import data from '../../data/characters/Ineffa.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const LC = 'lunarcharged'

export const Ineffa: Kit = extendGeneric(data, {
  hits: [
    // A1: Birgitta's extra hit after Burst, Lunar-Charged DMG of 65% ATK
    { id: 'a1', label: t('A1: Birgitta discharge (Lunar-Charged)', 'A1: разряд Биргитты (лунный заряд)'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'lunarDirect', lunar: LC, scaling: { atk: [scalar(sp, 'passive1', 0)] } }, enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
    { id: 'c2', label: t('C2: extra Lunar-Charged hit', 'C2: доп. удар лунного заряда'), talent: 'burst', element: 'electro', move: 'burst',
      kind: { type: 'lunarDirect', lunar: LC, scaling: { atk: [scalar(sp, 'constellation2', 0)] } }, enabled: (c) => c.member(c.owner).constellation >= 2 },
    { id: 'c6', label: t('C6: extra Lunar-Charged hit', 'C6: доп. удар лунного заряда'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'lunarDirect', lunar: LC, scaling: { atk: [scalar(sp, 'constellation6', 0)] } }, enabled: (c) => c.member(c.owner).constellation >= 6 },
  ],
  buffs: [
    {
      id: 'a0Base', label: t('Moonsign: Lunar-Charged Base DMG from ATK', 'Лунный знак: базовый бонус лунного заряда от атаки'), target: 'team',
      value: (c) => ({ [`${LC}_baseDmg_`]: Math.min(scalar(sp, 'passive3', 0) * ownerTotal(c, 'atk') / 100, scalar(sp, 'passive3', 1)) }),
    },
    {
      // GO: EM = 6% of Ineffa's ATK to the active character and to Ineffa, 20s after Burst
      id: 'a4', label: t('A4: EM from ATK after Burst', 'A4: МС от атаки после взрыва'), target: 'team', minAsc: 4,
      cond: { id: 'a4AfterBurst', label: t('Within 20s of Burst', '20 с после взрыва'), kind: 'toggle', default: true },
      value: (c) => (c.target === c.team.active || c.target === c.owner ? { eleMas: scalar(sp, 'passive2', 0) * ownerTotal(c, 'atk') } : {}),
    },
    {
      id: 'c1', label: t('C1: Lunar-Charged DMG from ATK after shield', 'C1: урон лунного заряда от атаки после щита'), target: 'team', minConst: 1,
      cond: { id: 'c1AfterShield', label: t('After the shield is created', 'После создания щита'), kind: 'toggle', default: true },
      value: (c) => ({ [`${LC}_dmg_`]: Math.min(scalar(sp, 'constellation1', 0) * ownerTotal(c, 'atk') / 100, scalar(sp, 'constellation1', 1)) }),
    },
  ],
})
void num
