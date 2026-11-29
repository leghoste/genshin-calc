// Port of GO libs/gi/sheets/src/Characters/Klee/index.tsx (without the Hexerei "Homework" locked passive).
import data from '../../data/characters/Klee.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const B = sp.burst
// GO: passive1 Explosive Spark: Charged Attack +50% DMG (GO constant 0.5); C1 Chained Reactions = 120% of a Burst hit;
// C2 enemy DEF −23%; C4 555% ATK explosion; C6 party Pyro DMG +10% (GO: constellation6[...])
export const Klee: Kit = extendGeneric(data, {
  hits: [
    { id: 'spark', label: t('A1: Explosive Spark Charged Attack (+50%)', 'A1: заряженная с искрой (+50%)'), talent: 'auto', element: 'pyro', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[3] } }, extra: () => ({ charged_dmg_: 0.5 }), enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
    { id: 'c1', label: t('C1: Chained Reactions (120% of a Burst hit)', 'C1: цепная реакция (120% удара взрыва)'), talent: 'burst', element: 'pyro', move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[0] } }, special: () => 1.2, enabled: (c) => c.member(c.owner).constellation >= 1 },
    { id: 'c4', label: t('C4: Sparkly Explosion (555% ATK)', 'C4: искристый взрыв (555% атаки)'), talent: 'burst', element: 'pyro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => 5.55 * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 4 },
  ],
  buffs: [
    { id: 'c2', label: t('C2: enemy DEF −23% (mines)', 'C2: защита врага −23% (мины)'), target: 'team', minConst: 2,
      cond: { id: 'ExplosiveFrags', label: t('Enemy hit by a mine (10s)', 'Враг поражён миной (10 с)'), kind: 'toggle', default: true },
      value: () => ({ enemyDefRed_: 0.23 }) },
    { id: 'c6', label: t('C6: party Pyro DMG +10%', 'C6: пиро урон отряда +10%'), target: 'team', minConst: 6,
      cond: { id: 'BlazingDelight', label: t('After the Burst (25s)', 'После взрыва (25 с)'), kind: 'toggle', default: true },
      value: () => ({ pyro_dmg_: 0.1 }) },
  ],
})
