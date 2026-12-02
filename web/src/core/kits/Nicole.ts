// Port of GO libs/gi/sheets/src/Characters/Nicole/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Nicole.json'
import type { BuffCtx, Kit } from '../engine/types'
import { ascOf } from '../stats'
import { getCharacter } from '../engine/registry'
import { HEXEREI } from '../engine/aggregate'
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
const c6 = (c: BuffCtx) => c.member(c.owner).constellation >= 6
/** the receiving character has Guidance of Theosis */
// (A1 upgrades the others: the one on the field, everyone at C6; her own Guidance is A4's, on or off the field, game text)
const guided = (c: BuffCtx) => grace(c) && !!num(c.cond(c.target === c.owner ? 'a4NicoleGuidance' : 'a1GuidanceActive')) && (c.target !== c.owner ? c.target === c.team.active || c6(c) : ascOf(c.member(c.owner)) >= 4)
const skillLv = (c: BuffCtx) => hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])
/** Hexerei: Secret Rite: a Hexerei character's projections + 300% of Nicole's ATK (gcsim asc.go hexereiOnProjection:
 * Nicole Hexerei, 2+ in the party, and the character it strikes for Hexerei too) */
const secretRite = (c: BuffCtx) => (hexereiOn(c) && HEXEREI.has(c.member(c.target).key) ? { all_dmgInc: scalar(sp, 'lockedPassive', 0) * ownerTotal(c, 'atk') } : {})

export const Nicole: Kit = extendGeneric(data, {
  drop: ['burst1'],
  // Arcane Projections are Coordinated Attacks of the character on the field, of that character's element, on their
  // ATK, "considered as having been dealt by them" (game text): rows lent to every member (HitDef.lend), at Nicole's
  // Burst level. No DMG type (gcsim AttackTagNone, the text names none), 0U: no aura, no reaction (Fandom notes).
  hits: [
    { id: 'projection', label: t('Burst: Arcane Projection (Nicole)', 'Взрыв: тайная проекция (Николь)'), talent: 'burst', element: 'pyro', move: 'other',
      kind: { type: 'talent', scaling: { atk: B[1] } }, extra: (c) => secretRite(c),
      lend: { label: t("Nicole's Burst: Arcane Projection", 'Взрыв Николь: тайная проекция') } },
    // C1: once per 6s a hit of the active character summons a projection for 600% of that character's ATK
    { id: 'c1Unity', label: t('C1: Arcane Projection: Unity (Nicole on field, 600% ATK)', 'C1: тайная проекция: единство (Николь на поле, 600% атаки)'), talent: 'burst', element: 'pyro', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation1', 0) * (stats.atk ?? 0) },
      extra: (c) => secretRite(c),
      enabled: (c) => c.member(c.owner).constellation >= 1,
      lend: { label: t("Nicole's C1: Arcane Projection: Unity (600% ATK)", 'C1 Николь: тайная проекция: единство (600% атаки)') } },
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
    // (C6: everyone's Grace is upgraded along with Nicole's and stays so off the field)
    // A1 (Methexis) observes the other active members: Nicole's own Guidance comes from A4 (Philokalia), 8s after the
    // on-field member's Elemental DMG hits, whether she is on the field or not (game text; gcsim asc.go a4Init)
    { id: 'a1', label: t('A1: the on-field teammate ATK +300 with Guidance', 'A1: атака союзника на поле +300 с наставлением'), target: 'others', minAsc: 1,
      cond: { id: 'a1GuidanceActive', label: t('Guidance active', 'Наставление активно'), kind: 'toggle', default: true },
      value: (c) => (grace(c) && (c.target === c.team.active || c6(c)) ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    { id: 'a4', label: t("A4: Nicole's own Guidance, ATK +300", 'A4: наставление самой Николь, атака +300'), target: 'self',
      cond: { id: 'a4NicoleGuidance', label: t("Nicole's Guidance (8s after the on-field member's Elemental hit)", 'Наставление Николь (8 с после стихийного удара персонажа на поле)'), kind: 'toggle', default: true },
      value: (c) => (ascOf(c.member(c.owner)) >= 4 && grace(c) ? { atk_total: scalar(sp, 'passive1', 2) } : {}) },
    HEXEREI_TOGGLE,
    // C4 (gcsim cons.go): 70% of Nicole's ATK added to the Normal, Charged, Plunging, Skill and Burst hits of a character
    // with Pathfinder's Blessing, 8 hits per Blessing
    { id: 'c4', label: t("C4: Pathfinder's Blessing, DMG +70% of Nicole's ATK", 'C4: Благословение первопроходца, урон +70% атаки Николь'), target: 'team', minConst: 4,
      cond: { id: 'c4Blessing', label: t("Pathfinder's Blessing", 'Благословение первопроходца'), kind: 'toggle', default: true },
      value: (c) => {
        // (a rotation says which hits gcsim added it to, as Nicole.c4Hit)
        const told = c.cond('c4Hit')
        if (typeof told === 'boolean' ? !told : !guided(c)) return {}
        // (and the amount: gcsim takes her ATK as the hit lands, with what that very hit just gave her, c4Amount)
        const v = told === true && typeof c.cond('c4Amount') === 'number' ? c.cond('c4Amount') as number : scalar(sp, 'constellation4', 2) * ownerTotal(c, 'atk')
        return { normal_dmgInc: v, charged_dmgInc: v, plunging_dmgInc: v, skill_dmgInc: v, burst_dmgInc: v }
      } },
    { id: 'c6', label: t('C6: characters with Guidance ignore 40% of DEF', 'C6: персонажи с наставлением игнорируют 40% защиты'), target: 'team', minConst: 6,
      value: (c) => ((typeof c.cond('c6Hit') === 'boolean' ? c.cond('c6Hit') : guided(c)) ? { enemyDefIgn_: scalar(sp, 'constellation6', 0) } : {}) },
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
