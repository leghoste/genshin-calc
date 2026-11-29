// Port of GO libs/gi/sheets/src/Characters/Nicole/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Nicole.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hexereiOn, HEXEREI_TOGGLE, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 4 Grace of Kenosis ATK = 15% of each member's own ATK (max skill[5] = 600, total stage); dm.burst: 0 DMG,
// 1 Arcane Projection 180% of the corresponding character's ATK (shown here for Nicole); passive1: active character ATK +300
// with Guidance; passive2 (A4): Nicole ATK +300 while off-field with Guidance; lockedPassive: projections + 300% ATK (Hexerei);
// C2 Grace ATK +300 more, all RES −25%
const grace = (c: BuffCtx) => !!num(c.cond('skillGraceActive'))
const skillLv = (c: BuffCtx) => hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])

export const Nicole: Kit = extendGeneric(data, {
  drop: ['burst1'],
  hits: [
    { id: 'projection', label: t('Burst: Arcane Projection (Nicole)', 'Взрыв: тайная проекция (Николь)'), talent: 'burst', element: 'pyro', move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[1] } },
      extra: (c) => (hexereiOn(c) ? { burst_dmgInc: scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'atk') } : {}) },
  ],
  buffs: [
    { id: 'grace', label: t('Grace of Kenosis: party ATK +15% of own ATK (max 600)', 'Благодать кенозиса: атака отряда +15% своей атаки (макс. 600)'), target: 'team',
      cond: { id: 'skillGraceActive', label: t('Grace of Kenosis active', 'Благодать активна'), kind: 'toggle', default: true },
      value: (c) => {
        const v = Math.min(at(S[5], skillLv(c)), at(S[4], skillLv(c)) * (c.premod[c.target].atk ?? 0))
        return { atk_total: v + (c.member(c.owner).constellation >= 2 ? scalar(sp, 'constellation2', 0) : 0) }
      } },
    { id: 'a1', label: t('A1: active character ATK +300 with Guidance', 'A1: атака активного +300 с наставлением'), target: 'active', minAsc: 1,
      cond: { id: 'a1GuidanceActive', label: t('Guidance active', 'Наставление активно'), kind: 'toggle', default: true },
      value: (c) => (grace(c) ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    { id: 'a4', label: t('A4: Nicole ATK +300 off-field with Guidance', 'A4: атака Николь +300 вне поля с наставлением'), target: 'self',
      cond: { id: 'a4NicoleGuidance', label: t("Nicole's Guidance (off-field)", 'Наставление Николь (вне поля)'), kind: 'toggle', default: false },
      value: (c) => (ascensionFor(c.member(c.owner).level) >= 4 && grace(c) && c.team.active !== c.owner ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    HEXEREI_TOGGLE,
    { id: 'c2', label: t('C2: all RES −25% during Grace', 'C2: все сопротивления −25% во время благодати'), target: 'team', minConst: 2,
      value: (c) => (grace(c) ? Object.fromEntries(['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'].map((e) => [`${e}_enemyRes_`, -scalar(sp, 'constellation2', 1)])) : {}) },
  ],
})
