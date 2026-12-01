// Port of GO libs/gi/sheets/src/Characters/Tartaglia/index.tsx.
import data from '../../data/characters/Tartaglia.json'
import type { HitDef, Kit, Move } from '../engine/types'
import { extendGeneric, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
// GO dm.riptide: auto 8 Riptide Flash (×3), 9 Riptide Burst (Normal Attack DMG, Hydro). dm.skill: 0 stance change, 1..5 melee
// N1..N5, 6+7 N6, 8+9 charged (Hydro, Normal/Charged DMG), 10 Riptide Slash (Skill). A0 Child of Warrior: party Normal Attack
// talent level +1
const hydro = (id: string, en: string, ru: string, talent: 'auto' | 'skill', move: Move, rows: number[][]): HitDef => ({
  id, label: t(en, ru), talent, element: 'hydro', move,
  kind: { type: 'talent', scaling: ({ stats, talentLevel }) => rows.reduce((a, r) => a + r[Math.min(talentLevel, r.length) - 1], 0) * (stats.atk ?? 0) },
  ...(rows.length > 1 ? { parts: rows } : {}),
})

export const Tartaglia: Kit = extendGeneric(data, {
  drop: ['auto8', 'auto9'],
  dropTalents: ['skill'],
  hits: [
    hydro('flash', 'Riptide Flash (each)', 'Вспышка разрыва (каждая)', 'auto', 'normal', [A[8]]),
    hydro('riptideBurst', 'Riptide Burst', 'Взрыв разрыва', 'auto', 'normal', [A[9]]),
    hydro('stance', 'Skill: stance change', 'Навык: смена стойки', 'skill', 'skill', [S[0]]),
    hydro('meleeN1', 'Melee N1', 'Ближний бой: обычная 1', 'skill', 'normal', [S[1]]),
    hydro('meleeN2', 'Melee N2', 'Ближний бой: обычная 2', 'skill', 'normal', [S[2]]),
    hydro('meleeN3', 'Melee N3', 'Ближний бой: обычная 3', 'skill', 'normal', [S[3]]),
    hydro('meleeN4', 'Melee N4', 'Ближний бой: обычная 4', 'skill', 'normal', [S[4]]),
    hydro('meleeN5', 'Melee N5', 'Ближний бой: обычная 5', 'skill', 'normal', [S[5]]),
    hydro('meleeN6', 'Melee N6 (total)', 'Ближний бой: обычная 6 (сумма)', 'skill', 'normal', [S[6], S[7]]),
    hydro('meleeCA', 'Melee Charged Attack (total)', 'Ближний бой: заряженная (сумма)', 'skill', 'charged', [S[8], S[9]]),
    hydro('slash', 'Riptide Slash', 'Рассечение разрыва', 'skill', 'skill', [S[10]]),
  ],
  buffs: [
    { id: 'a0', label: t('Child of Warrior: party Normal Attack level +1', 'Дитя войны: уровень обычной атаки отряда +1'), target: 'team',
      value: () => ({ autoBoost: 1 }) },
  ],
})
