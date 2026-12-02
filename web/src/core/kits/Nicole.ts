// Port of GO libs/gi/sheets/src/Characters/Nicole/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Nicole.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { getCharacter } from '../engine/registry'
import { at, extendGeneric, hexereiOn, HEXEREI_TOGGLE, hitTalentLevel, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 4 Grace of Kenosis ATK = 15% of Nicole's ATK for everyone (max skill[5] = 600; the game's text and gcsim: "based on
// Nicole's ATK", where GO takes each member's own); dm.burst: 0 DMG,
// 1 Arcane Projection 180% of the corresponding character's ATK (shown here for Nicole); passive1: active character ATK +300
// with Guidance; passive2 (A4): Nicole ATK +300 while off-field with Guidance; lockedPassive: projections + 300% ATK (Hexerei);
// C2 Grace ATK +300 more, all RES −25%
const ELES7 = ['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'] as const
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
    { id: 'grace', label: t("Grace of Kenosis: party ATK +15% of Nicole's ATK (max 600)", 'Благодать кенозиса: атака отряда +15% атаки Николь (макс. 600)'), target: 'team',
      cond: { id: 'skillGraceActive', label: t('Grace of Kenosis active', 'Благодать активна'), kind: 'toggle', default: true },
      value: (c) => {
        // (a rotation gives the amount gcsim had on the hit, as Nicole.graceAmount)
        const amt = c.cond('graceAmount')
        const v = typeof amt === 'number' ? amt : Math.min(at(S[5], skillLv(c)), at(S[4], skillLv(c)) * (c.premod[c.owner].atk ?? 0))
        return { atk_total: v + (c.member(c.owner).constellation >= 2 ? scalar(sp, 'constellation2', 0) : 0) }
      } },
    { id: 'a1', label: t('A1: active character ATK +300 with Guidance', 'A1: атака активного +300 с наставлением'), target: 'active', minAsc: 1,
      cond: { id: 'a1GuidanceActive', label: t('Guidance active', 'Наставление активно'), kind: 'toggle', default: true },
      value: (c) => (grace(c) ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    { id: 'a4', label: t('A4: Nicole ATK +300 off-field with Guidance', 'A4: атака Николь +300 вне поля с наставлением'), target: 'self',
      cond: { id: 'a4NicoleGuidance', label: t("Nicole's Guidance (off-field)", 'Наставление Николь (вне поля)'), kind: 'toggle', default: true },
      value: (c) => (ascOf(c.member(c.owner)) >= 4 && grace(c) && c.team.active !== c.owner ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    HEXEREI_TOGGLE,
    // C2 (the game's text and gcsim): the RES of the element of each character that has Guidance of Theosis, the
    // on-field one outside a rotation; a rotation says which elements are shredded (Nicole.c2Shred_<element>)
    { id: 'c2', label: t("C2: RES −25% for the element of a character with Guidance", 'C2: сопротивление −25% элементу персонажа с наставлением'), target: 'team', minConst: 2,
      value: (c) => {
        const v = -scalar(sp, 'constellation2', 1)
        const told = ELES7.filter((e) => typeof c.cond(`c2Shred_${e}`) === 'boolean')
        if (told.length) return Object.fromEntries(told.filter((e) => c.cond(`c2Shred_${e}`)).map((e) => [`${e}_enemyRes_`, v]))
        const e = getCharacter(c.member(c.team.active).key).element
        return grace(c) && num(c.cond('a1GuidanceActive')) && e !== 'physical' ? { [`${e}_enemyRes_`]: v } : {}
      } },
  ],
})
