// Port of GO libs/gi/sheets/src/Characters/Nilou/index.tsx.
import data from '../../data/characters/Nilou.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
// GO: Golden Chalice's Bounty needs a party of only Hydro and Dendro (at least one Dendro). passive1: party EM +100 after
// a Lunar Prayer hit; passive2: party Bloom DMG +9% per 1000 Max HP above 30000, max 400%; C2 Hydro/Dendro RES −35%;
// C4 Burst DMG +50% after the 3rd dance hit; C6 CRIT Rate/DMG +0.6%/+1.2% per 1000 Max HP (max 30%/60%)
const bounty = (c: BuffCtx) => {
  const e = c.tally.element
  const total = Object.values(e).reduce((a, b) => a + b, 0)
  return ascOf(c.member(c.owner)) >= 1 && (e.dendro ?? 0) >= 1 && (e.dendro ?? 0) + (e.hydro ?? 0) === total && !!num(c.cond('a1AfterSkill'))
}

export const Nilou: Kit = extendGeneric(data, {
  // C1: Luminous Illusion DMG +65%
  patch: { skill3: { extra: (c) => (c.member(c.owner).constellation >= 1 ? { skill_dmg_: scalar(sp, 'constellation1', 0) } : {}) } },
  buffs: [
    { id: 'bounty', label: t("Golden Chalice's Bounty (Hydro/Dendro-only party)", 'Дар золотой чаши (отряд только гидро/дендро)'), target: 'team',
      cond: { id: 'a1AfterSkill', label: t('After the third dance step', 'После третьего шага танца'), kind: 'toggle', default: true },
      value: (c) => {
        if (!bounty(c)) return {}
        const out: Record<string, number> = {}
        if (ascOf(c.member(c.owner)) >= 4) {
          out.bloom_dmg_ = Math.min(scalar(sp, 'passive2', 2), scalar(sp, 'passive2', 0) * Math.max(0, ownerTotal(c, 'hp') - scalar(sp, 'passive2', 1)) / 1000)
        }
        if (c.member(c.owner).constellation >= 2) { out.hydro_enemyRes_ = -scalar(sp, 'constellation2', 0); out.dendro_enemyRes_ = -scalar(sp, 'constellation2', 1) }
        return out
      } },
    // A1's EM is a second effect of the Bounty: +100 for 10s on characters hit by Dendro attacks (game text; gcsim
    // nilou-a1-em, separate from the Bountiful Core status)
    { id: 'bountyEm', label: t("Golden Chalice's Bounty: EM +100", 'Дар золотой чаши: МС +100'), target: 'team',
      cond: { id: 'a1DendroHitEm', label: t('Hit by a Dendro attack (10s)', 'Под дендро-атакой (10 с)'), kind: 'toggle', default: true },
      value: (c) => (bounty(c) ? { eleMas: scalar(sp, 'passive1', 1) } : {}) },
    { id: 'c4', label: t('C4: Burst DMG +50%', 'C4: урон взрыва +50%'), target: 'self', minConst: 4,
      cond: { id: 'c4AfterPirHit', label: t('After the Pirouette hit (8s)', 'После удара пируэта (8 с)'), kind: 'toggle', default: true },
      value: () => ({ burst_dmg_: scalar(sp, 'constellation4', 1) }) },
    { id: 'c6', label: t('C6: CRIT from Max HP', 'C6: крит от макс. HP'), target: 'self', minConst: 6,
      value: (c) => { const k = ownerTotal(c, 'hp') / 1000; return { critRate_: Math.min(scalar(sp, 'constellation6', 2), k * scalar(sp, 'constellation6', 0)), critDMG_: Math.min(scalar(sp, 'constellation6', 3), k * scalar(sp, 'constellation6', 1)) } } },
  ],
})
