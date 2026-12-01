// Port of GO libs/gi/sheets/src/Characters/Venti/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Venti.json'
import type { HitDef, Kit } from '../engine/types'
import { absorbedElement, extendGeneric, num, t, hexereiOn, HEXEREI_TOGGLE, scalar, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
// GO dm.burst: 0 DoT (Anemo), 1 absorbed-element DMG; C2 Anemo/Physical RES −12% (GO constant; another −12% vs launched enemies, not modelled);
// C4 Anemo DMG +25% after picking up a particle; C6 Anemo and absorbed-element RES −20%.
// Absorbed element here = first Pyro/Hydro/Electro/Cryo teammate in party order.
const ABS = ['pyro', 'hydro', 'electro', 'cryo'] as const

export const Venti: Kit = extendGeneric(data, {
  drop: ['burst1'],
  hits: ABS.map((e): HitDef => ({
    id: `absorb_${e}`, label: t(`Burst: absorbed ${e} DMG`, `Взрыв: поглощённый урон (${e})`), talent: 'burst', element: e, move: 'burst',
    kind: { type: 'talent', scaling: { atk: B[1] } }, enabled: (c) => absorbedElement(c) === e,
  })),
  buffs: [
    { id: 'c2', label: t('C2: Anemo/Physical RES decrease', 'C2: снижение анемо/физ. сопротивления'), target: 'team', minConst: 2,
      cond: { id: 'c2', label: t('Enemy hit by the Skill', 'Враг поражён навыком'), kind: 'toggle', default: true },
      value: () => ({ anemo_enemyRes_: -0.12, physical_enemyRes_: -0.12 }) },
    { id: 'c4', label: t('C4: Anemo DMG +25%', 'C4: анемо урон +25%'), target: 'self', minConst: 4,
      cond: { id: 'c4', label: t('After picking up a particle (10s)', 'После подбора частицы (10 с)'), kind: 'toggle', default: true },
      value: () => ({ anemo_dmg_: 0.25 }) },
    { id: 'c6', label: t('C6: Anemo and absorbed-element RES −20%', 'C6: анемо и поглощённое сопротивление −20%'), target: 'team', minConst: 6,
      cond: { id: 'c6', label: t('Enemy hit by the Burst', 'Враг поражён взрывом'), kind: 'toggle', default: true },
      value: (c) => { const e = absorbedElement(c); return { anemo_enemyRes_: -0.2, ...(e ? { [`${e}_enemyRes_`]: -0.2 } : {}) } } },
    HEXEREI_TOGGLE,
    { id: 'hexSwirl', label: t('Hexerei: active character DMG +50% after a Swirl in the Stormeye', 'Ведьмовство: урон активного +50% после рассеивания в Оке бури'), target: 'active',
      cond: { id: 'lockBurstSwirl', label: t('After a Swirl in the Stormeye (4s)', 'После рассеивания в Оке бури (4 с)'), kind: 'toggle', default: true },
      value: (c) => (hexereiOn(c) ? { dmg_: scalar(sp, 'lockedPassive', 0) } : {}) },
    { id: 'hexStormeye', label: t('Hexerei: Stormeye deals 135%', 'Ведьмовство: Око бури наносит 135%'), target: 'self',
      value: (c) => (hexereiOn(c) && num(c.cond('lockBurstSwirl')) ? { burst_dmg_mult: scalar(sp, 'lockedPassive', 1) - 1 } : {}) },
  ],
})
