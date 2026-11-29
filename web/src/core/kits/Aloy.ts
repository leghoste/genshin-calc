// Port of GO libs/gi/sheets/src/Characters/Aloy/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Aloy.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const boosts = { c3: 'burst', c5: 'skill' } as const
// GO dm.skill: 4..6 Coil Normal Attack DMG bonus (1/2/3 stacks), 7 Rushing Ice; passive1 (A1): Aloy ATK +16% (GO constant),
// teammates +8% after a Coil stack; passive2 (A4): Cryo DMG +3.5% per second in Rushing Ice (10)
const coil = (c: BuffCtx) => Math.min(4, Math.max(0, num(c.cond('coil'))))

export const Aloy: Kit = extendGeneric(data, {
  buffs: [
    { id: 'coil', label: t('Coil / Rushing Ice: Normal Attack DMG bonus', 'Спираль / ледяной натиск: бонус обычных атак'), target: 'self',
      cond: { id: 'coil', label: t('Coil stacks (4 means Rushing Ice)', 'Стаки спирали (4 — ледяной натиск)'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => { const n = coil(c); return n ? { normal_dmg_: at(S[3 + n], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])) } : {} } },
    { id: 'a1self', label: t('A1: ATK +16% after a Coil stack', 'A1: атака +16% после стака спирали'), target: 'self', minAsc: 1,
      cond: { id: 'A1', label: t('After a Coil stack (10s)', 'После стака спирали (10 с)'), kind: 'toggle', default: true }, value: () => ({ atk_: 0.16 }) },
    { id: 'a1team', label: t('A1: teammates ATK +8%', 'A1: атака союзников +8%'), target: 'others', minAsc: 1,
      cond: { id: 'A1', label: t('After a Coil stack (10s)', 'После стака спирали (10 с)'), kind: 'toggle', default: true }, value: () => ({ atk_: scalar(sp, 'passive1', 0) }) },
    { id: 'a4', label: t('A4: Cryo DMG +3.5% per second in Rushing Ice', 'A4: крио урон +3,5% за секунду ледяного натиска'), target: 'self', minAsc: 4,
      cond: { id: 'A4', label: t('Seconds in Rushing Ice', 'Секунд натиска'), kind: 'stacks', max: 10, default: 10 },
      value: (c) => (ascensionFor(c.member(c.owner).level) >= 4 ? { cryo_dmg_: Math.min(10, num(c.cond('A4'))) * scalar(sp, 'passive2', 0) } : {}) },
  ],
})
