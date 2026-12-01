// Port of GO libs/gi/sheets/src/Characters/Lisa/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Lisa.json'
import type { Kit } from '../engine/types'
import { extendGeneric, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO passive2 (A4): enemies hit by the Burst have DEF −15% for 10s
export const Lisa: Kit = extendGeneric(data, {
  hits: [
    // the Lightning Rose's landing: 10% ATK, not in the talent table (gcsim lisa/burst.go "Lightning Rose (Initial)")
    { id: 'roseInitial', label: t('Lightning Rose: landing (10% ATK)', 'Роза молний: появление (10% атаки)'), talent: 'burst', element: 'electro', move: 'burst',
      kind: { type: 'talent', scaling: ({ stats }) => 0.1 * (stats.atk ?? 0) } },
  ],
  buffs: [
    { id: 'a4', label: t('A4: enemy DEF −15% after a Burst hit', 'A4: защита врага −15% после удара взрыва'), target: 'team', minAsc: 4,
      cond: { id: 'a4DefShred', label: t('Hit by the Burst (10s)', 'Поражён взрывом (10 с)'), kind: 'toggle', default: true },
      value: () => ({ enemyDefRed_: scalar(sp, 'passive2', 0) }) },
  ],
})
