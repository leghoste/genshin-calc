// Port of GO libs/gi/sheets/src/Characters/Nefer/index.tsx (Lunar-Bloom parts).
import data from '../../data/characters/Nefer.json'
import type { BuffCtx, Kit, TeamCtx } from '../engine/types'
import { ascOf } from '../stats'
import { at, extendGeneric, num, ownerTotal, scalar, t, talentLevelOf, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
const LB = 'lunarbloom'
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 0/1 Skill ATK/EM, 4/5 Phantasm 1 ATK/EM, 6/7 Phantasm 2 ATK/EM, 8..10 Shade 1..3 (Lunar-Bloom, EM)
// GO dm.burst: 0/1 hit 1 ATK/EM, 2/3 hit 2 ATK/EM, 4 DMG per Veil absorbed

/** A1 (Ascendant Gleam): Phantasm Performance DMG +8% per Veil of Falsehood; 4–5 Veils need C2. */
/** Veil of Falsehood stack limit: 3, C2 raises it to 5 */
const veilCap = (team: TeamCtx, owner: number) => (team.members[owner].constellation >= 2 ? 5 : 3)
const veils = (c: BuffCtx) => {
  const m = c.member(c.owner)
  if (ascOf(m) < 1 || c.tally.moonsign < 2) return 0
  return Math.min(num(c.cond('a1VeilStacks')), m.constellation >= 2 ? 5 : 3)
}
const veilMult = (c: BuffCtx) => 1 + veils(c) * scalar(sp, 'passive1', 5)
const c1Add = (c: BuffCtx) => (c.member(c.owner).constellation >= 1 ? scalar(sp, 'constellation1', 0) : 0)
// Shade hits: (talent MV + C1 flat MV) × EM, Lunar-Bloom, × Veil multiplier
const shade = (i: number, n: number) => ({
  id: `shade${n}`, label: t(`Phantasm Performance: Shade ${n} (Lunar-Bloom)`, `Фантасмагория: тень ${n} (лунная бутонизация)`),
  talent: 'skill' as const, element: 'dendro' as const, move: 'charged' as const,
  kind: { type: 'lunarDirect' as const, lunar: LB as 'lunarbloom', scaling: { eleMas: S[i] } },
  special: (c: BuffCtx) => {
    const lv = talentLevelOf(c.member(c.owner), boosts, 'skill')
    const mv = at(S[i], lv)
    return veilMult(c) * (mv + c1Add(c)) / mv
  },
})

export const Nefer: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'dendro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0], eleMas: S[1] } } },
    { id: 'phantasm1', label: t('Phantasm Performance: Nefer hit 1', 'Фантасмагория: удар Нефер 1'), talent: 'skill', element: 'dendro', move: 'charged',
      kind: { type: 'talent', scaling: ({ stats, talentLevel }) => at(S[4], talentLevel) * (stats.atk ?? 0) + at(S[5], talentLevel) * (stats.eleMas ?? 0) }, special: veilMult },
    { id: 'phantasm2', label: t('Phantasm Performance: Nefer hit 2', 'Фантасмагория: удар Нефер 2'), talent: 'skill', element: 'dendro', move: 'charged',
      kind: { type: 'talent', scaling: ({ stats, talentLevel }) => at(S[6], talentLevel) * (stats.atk ?? 0) + at(S[7], talentLevel) * (stats.eleMas ?? 0) }, special: veilMult,
      enabled: (c) => c.member(c.owner).constellation < 6 },
    {
      id: 'phantasm2c6', label: t('C6: Phantasm Performance Nefer hit 2 (Lunar-Bloom)', 'C6: удар Нефер 2 (лунная бутонизация)'), talent: 'skill', element: 'dendro', move: 'charged',
      kind: { type: 'lunarDirect', lunar: LB, scaling: { eleMas: [scalar(sp, 'constellation6', 0)] } },
      special: (c) => veilMult(c) * (scalar(sp, 'constellation6', 0) + c1Add(c)) / scalar(sp, 'constellation6', 0),
      enabled: (c) => c.member(c.owner).constellation >= 6,
    },
    shade(8, 1), shade(9, 2), shade(10, 3),
    { id: 'burst1', label: t('Burst hit 1', 'Взрыв: удар 1'), talent: 'burst', element: 'dendro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0], eleMas: B[1] } } },
    { id: 'burst2', label: t('Burst hit 2', 'Взрыв: удар 2'), talent: 'burst', element: 'dendro', move: 'burst', kind: { type: 'talent', scaling: { atk: B[2], eleMas: B[3] } } },
    {
      id: 'c6', label: t('C6: extra Lunar-Bloom hit', 'C6: доп. удар лунной бутонизации'), talent: 'skill', element: 'dendro', move: 'charged',
      kind: { type: 'lunarDirect', lunar: LB, scaling: { eleMas: [scalar(sp, 'constellation6', 1)] } },
      special: (c) => veilMult(c) * (scalar(sp, 'constellation6', 1) + c1Add(c)) / scalar(sp, 'constellation6', 1),
      enabled: (c) => c.member(c.owner).constellation >= 6,
    },
  ],
  buffs: [
    { id: 'veils', label: t('Veils of Falsehood', 'Покровы лжи'), target: 'self',
      cond: { id: 'a1VeilStacks', label: t('Veil stacks', 'Стаки покровов'), kind: 'stacks', max: 5, maxFor: veilCap, defaultFor: veilCap },
      value: (c) => {
        const n = veils(c)
        const C2 = c.member(c.owner).constellation >= 2
        return { eleMas: C2 ? (n >= 5 ? scalar(sp, 'constellation2', 2) : 0) : n >= 3 ? scalar(sp, 'passive1', 2) : 0 }
      } },
    { id: 'burstVeils', label: t('Burst: DMG per Veil absorbed', 'Взрыв: урон за поглощённые покровы'), target: 'self',
      cond: { id: 'burstVeilsAbsorbed', label: t('Veils absorbed by Burst', 'Покровов поглощено взрывом'), kind: 'stacks', max: 5, maxFor: veilCap, defaultFor: veilCap },
      value: (c) => {
        const m = c.member(c.owner)
        if (ascOf(m) < 1 || c.tally.moonsign < 2) return {}
        const n = Math.min(num(c.cond('burstVeilsAbsorbed')), m.constellation >= 2 ? 5 : 3)
        return { burst_dmg_: n * at(B[4], talentLevelOf(m, boosts, 'burst')) }
      } },
    { id: 'a0Base', label: t('Moonsign: Lunar-Bloom Base DMG from EM', 'Лунное знамение: базовый бонус лунной бутонизации от МС'), target: 'team',
      value: (c) => ({ [`${LB}_baseDmg_`]: Math.min(scalar(sp, 'passive3', 0) * ownerTotal(c, 'eleMas'), scalar(sp, 'passive3', 1)) }) },
    { id: 'c4', label: t('C4: Dendro RES −20%', 'C4: −20% дендро-сопротивления'), target: 'team', minConst: 4,
      cond: { id: 'c4ShadowDance', label: t('Shadow Dance active', 'Танец теней активен'), kind: 'toggle', default: true },
      value: () => ({ dendro_enemyRes_: -scalar(sp, 'constellation4', 2) }) },
    { id: 'c6', label: t('C6: Lunar-Bloom Elevation', 'C6: Возвышение лунной бутонизации'), target: 'self', minConst: 6,
      value: (c) => (c.tally.moonsign >= 2 ? { [`${LB}_specialDmg_`]: scalar(sp, 'constellation6', 2) } : {}) },
  ],
})
