// Port of GO libs/gi/sheets/src/Characters/Gaming/index.tsx (other talent hits from the generic table).
import data from '../../data/characters/Gaming.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
// GO dmgFormulas.skill.cloudstriderDmg: Pyro plunging (impact) DMG on the Skill talent; passive2: +20% while his HP is
// above 50%; C2 ATK +20% after an overheal; C6 Cloudstrider CRIT Rate +20%, CRIT DMG +40%
const cloudExtra = (c: BuffCtx): Record<string, number> => {
  const out: Record<string, number> = {}
  if (ascensionFor(c.member(c.owner).level) >= 4 && num(c.cond('a4HpState'))) out.plunging_dmg_ = scalar(sp, 'passive2', 2)
  if (c.member(c.owner).constellation >= 6) { out.plunging_critRate_ = scalar(sp, 'constellation6', 0); out.plunging_critDMG_ = scalar(sp, 'constellation6', 1) }
  return out
}

export const Gaming: Kit = extendGeneric(data, {
  drop: ['skill0'],
  hits: [
    { id: 'cloudstrider', label: t('Plunging Attack: Charmed Cloudstrider', 'Удар в падении: очарованный облачный странник'), talent: 'skill', element: 'pyro', move: 'plunging',
      kind: { type: 'talent', scaling: { atk: S[0] } }, extra: cloudExtra },
  ],
  buffs: [
    { id: 'a4', label: t('A4: Cloudstrider DMG +20% while HP above 50%', 'A4: урон странника +20% при HP выше 50%'), target: 'self', minAsc: 4,
      cond: { id: 'a4HpState', label: t('HP above 50%', 'HP выше 50%'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'c2', label: t('C2: ATK +20% after an overheal', 'C2: атака +20% после избыточного лечения'), target: 'self', minConst: 2,
      cond: { id: 'c2Overheal', label: t('Overhealed (5s)', 'Избыточное лечение (5 с)'), kind: 'toggle', default: false }, value: () => ({ atk_: scalar(sp, 'constellation2', 0) }) },
  ],
})
