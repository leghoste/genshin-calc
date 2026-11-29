// Port of GO libs/gi/sheets/src/Characters/Prune/index.tsx (incl. the Hexerei "Secret Rite" locked passive; C0 parts).
import data from '../../data/characters/Prune.json'
import type { BuffCtx, Kit } from '../engine/types'
import { HEXEREI } from '../engine/aggregate'
import { getCharacter } from '../engine/registry'
import { ascensionFor } from '../stats'
import { extendGeneric, hexereiOn, HEXEREI_TOGGLE, moveDmg, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: passive1 extra hit 150% ATK (Anemo, no move bonus); passive2 Rally: other members' Normal/Charged/Plunging/Skill/Burst
// DMG +0.025% per ATK above 2000 (max 50%); Hexerei: Prune ATK +60% after a Rally reaction, Hexerei Anemo members ATK +30%
// after a Swirl
const rally = (c: BuffCtx) => ascensionFor(c.member(c.owner).level) >= 4 && !!num(c.cond('a4Rally'))

export const Prune: Kit = extendGeneric(data, {
  hits: [
    { id: 'a1', label: t('A1: extra hit (150% ATK)', 'A1: доп. удар (150% атаки)'), talent: 'skill', element: 'anemo', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'passive1', 0) * (stats.atk ?? 0) }, enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
  ],
  buffs: [
    { id: 'a4', label: t('A4 Rally: party DMG from ATK above 2000 (max 50%)', 'A4: урон отряда от атаки выше 2000 (макс. 50%)'), target: 'others',
      cond: { id: 'a4Rally', label: t('Rally active', 'Сбор активен'), kind: 'toggle', default: true },
      value: (c) => (rally(c) ? moveDmg(Math.max(0, Math.min(scalar(sp, 'passive2', 2), scalar(sp, 'passive2', 0) * ((c.premod[c.owner].atk ?? 0) - scalar(sp, 'passive2', 3))))) : {}) },
    HEXEREI_TOGGLE,
    { id: 'hexSelf', label: t('Hexerei: ATK +60% after a Rally reaction', 'Хексерай: атака +60% после реакции сбора'), target: 'self',
      cond: { id: 'lockRallyReaction', label: t('After a Rally reaction (5s)', 'После реакции сбора (5 с)'), kind: 'toggle', default: true },
      value: (c) => (hexereiOn(c) && rally(c) ? { atk_: scalar(sp, 'lockedPassive', 0) } : {}) },
    { id: 'hexTeam', label: t('Hexerei: Hexerei Anemo members ATK +30% after a Swirl', 'Хексерай: атака анемо-хексерай +30% после рассеивания'), target: 'others',
      value: (c) => (hexereiOn(c) && rally(c) && num(c.cond('lockRallyReaction')) && HEXEREI.has(c.team.members[c.target].key)
        && getCharacter(c.team.members[c.target].key)?.element === 'anemo' ? { atk_: scalar(sp, 'lockedPassive', 2) } : {}) },
  ],
})
