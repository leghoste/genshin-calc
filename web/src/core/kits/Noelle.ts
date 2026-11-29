// Port of GO libs/gi/sheets/src/Characters/Noelle/index.tsx (talent hits from the generic table).
import data from '../../data/characters/Noelle.json'
import type { BuffCtx, Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.burst[2]: Sweeping Time ATK + DEF × burst[2] (C6: + 50% DEF), Geo infusion; C2 Charged DMG +15%; C4 400% ATK Geo hit
const inBurst = (c: BuffCtx) => !!num(c.cond('SweepingTime'))

export const Noelle: Kit = extendGeneric(data, {
  infusion: { element: 'geo', when: inBurst },
  hits: [
    { id: 'c4', label: t('C4: Breastplate explosion (400% ATK)', 'C4: взрыв доспеха (400% атаки)'), talent: 'skill', element: 'geo', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation4', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 4 },
  ],
  buffs: [
    { id: 'burst', label: t('Sweeping Time: ATK from DEF, Geo infusion', 'Время уборки: атака от защиты, гео наделение'), target: 'self',
      cond: { id: 'SweepingTime', label: t('In Sweeping Time', 'Во время уборки'), kind: 'toggle', default: true },
      value: (c) => {
        const r = at(B[2], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) + (c.member(c.owner).constellation >= 6 ? scalar(sp, 'constellation6', 0) : 0)
        return { atk: r * ownerTotal(c, 'def') }
      } },
    { id: 'c2', label: t('C2: Charged Attack DMG +15%', 'C2: урон заряженных +15%'), target: 'self', minConst: 2, value: () => ({ charged_dmg_: scalar(sp, 'constellation2', 1) }) },
  ],
})
