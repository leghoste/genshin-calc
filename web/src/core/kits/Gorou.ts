// Port of GO libs/gi/sheets/src/Characters/Gorou/index.tsx.
import data from '../../data/characters/Gorou.json'
import type { Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 1 flat DEF for the active character (1+ Geo), 2 Geo DMG +15% (3+ Geo); passive1: party DEF +25% after the
// Burst; passive2: own Skill +156% DEF, Burst +15.6% DEF (flat); C6 Geo CRIT DMG +10/20/40% by Geo count
export const Gorou: Kit = extendGeneric(data, {
  buffs: [
    { id: 'banner', label: t('General\'s War Banner: DEF / Geo DMG by Geo count', 'Боевое знамя: защита / гео урон по числу гео'), target: 'active',
      cond: { id: 'inField', label: t('Active character in the field', 'Активный в поле'), kind: 'toggle', default: true },
      value: (c) => {
        const geo = c.tally.element.geo ?? 0
        const out: Record<string, number> = {}
        if (geo >= 1) out.def = at(S[1], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner]))
        if (geo >= 3) out.geo_dmg_ = scalar(sp, 'skill', 2)
        if (c.member(c.owner).constellation >= 6 && geo >= 1) out.geo_critDMG_ = scalar(sp, 'constellation6', Math.min(3, geo) - 1)
        return out
      } },
    { id: 'a1', label: t('A1: party DEF +25% after the Burst', 'A1: защита отряда +25% после взрыва'), target: 'team', minAsc: 1,
      cond: { id: 'afterBurst', label: t('After the Burst (12s)', 'После взрыва (12 с)'), kind: 'toggle', default: true },
      value: () => ({ def_: scalar(sp, 'passive1', 0) }) },
    { id: 'a4', label: t('A4: Skill/Burst DMG from DEF', 'A4: урон навыка/взрыва от защиты'), target: 'self',
      value: (c) => (ascensionFor(c.member(c.owner).level) >= 4 ? { skill_dmgInc: scalar(sp, 'passive2', 0) * ownerTotal(c, 'def'), burst_dmgInc: scalar(sp, 'passive2', 1) * ownerTotal(c, 'def') } : {}) },
  ],
})
