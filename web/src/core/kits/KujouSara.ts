// Port of GO libs/gi/sheets/src/Characters/KujouSara/index.tsx.
import data from '../../data/characters/KujouSara.json'
import type { Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const boosts = { c3: 'burst', c5: 'skill' } as const
// GO dm.skill[1]: Tengu Juurai ATK bonus = Sara's base ATK × skill[1] to the active character; C2 extra crowfeather at 30%;
// C6 Electro CRIT DMG +60% with the ATK bonus
export const KujouSara: Kit = extendGeneric(data, {
  hits: [
    { id: 'c2', label: t('C2: weaker Tengu Juurai (30%)', 'C2: ослабленный Тэнгу Дзюрай (30%)'), talent: 'skill', element: 'electro', move: 'skill',
      kind: { type: 'talent', scaling: { atk: S[0] } }, special: () => scalar(sp, 'constellation2', 0), enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    { id: 'tengu', label: t('Tengu Juurai: ATK bonus from base ATK', 'Тэнгу Дзюрай: атака от базовой атаки'), target: 'active',
      cond: { id: 'TenguJuuraiAmbush', label: t('Active character got the bonus', 'Активный получил бонус'), kind: 'toggle', default: true },
      value: (c) => {
        const out: Record<string, number> = { atk: c.base[c.owner].atk * at(S[1], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])) }
        // (a rotation says for each hit whether it had the CRIT DMG, c6Hit: below)
        if (c.member(c.owner).constellation >= 6 && num(c.cond('c6')) && c.cond('c6Hit') === undefined) out.electro_critDMG_ = scalar(sp, 'constellation6', 0)
        return out
      } },
    // (gcsim's Tengu Juurai: Ambush already crits with it, though the ATK bonus comes too late for that hit)
    { id: 'c6', label: t('C6: Electro CRIT DMG +60%', 'C6: крит. урон электро +60%'), target: 'team', minConst: 6,
      cond: { id: 'c6', label: t('With the ATK bonus', 'С бонусом атаки'), kind: 'toggle', default: true },
      value: (c) => (c.cond('c6Hit') === true ? { electro_critDMG_: scalar(sp, 'constellation6', 0) } : {}) },
  ],
})
