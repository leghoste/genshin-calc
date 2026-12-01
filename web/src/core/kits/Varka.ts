// Port of GO libs/gi/sheets/src/Characters/Varka/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Varka.json'
import type { BuffCtx, Element, HitDef, Kit, Move } from '../engine/types'
import { ascOf } from '../stats'
import { extendGeneric, HEXEREI_TOGGLE, num, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill (Sturm und Drang): 2 N1 (PHEC), 3/4 N2 (PHEC/Anemo), 5/6 N3, 7/8 N4, 9/10 N5, 11/12 charged,
// 13/14 Four Winds' Ascension (Skill), 15/16 Azure Devour (Charged). The PHEC element is the party's Pyro > Hydro > Electro >
// Cryo (Physical if none). passive1: Anemo and PHEC DMG + 10% per 1000 ATK (max 25%), Sturm hits ×1.4 with 2 Anemo or 2 of the
// PHEC element, ×2.2 with both; passive2: Sturm DMG +7.5% per stack (4); C1 extra Four Winds/Azure at 200%; C2 800% ATK Anemo;
// C4 party Anemo/swirled DMG +20%; C6 CRIT DMG +20% per A4 stack
const PHEC = ['pyro', 'hydro', 'electro', 'cryo'] as const
const phec = (c: BuffCtx): Element => PHEC.find((e) => (c.tally.element[e] ?? 0) >= 1) ?? 'physical'
const sturmMult = (c: BuffCtx) => {
  const e = phec(c)
  if (ascOf(c.member(c.owner)) < 1 || e === 'physical') return 1
  const n = ((c.tally.element[e] ?? 0) >= 2 ? 1 : 0) + ((c.tally.element.anemo ?? 0) >= 2 ? 1 : 0)
  return n === 2 ? scalar(sp, 'passive1', 3) : n === 1 ? scalar(sp, 'passive1', 2) : 1
}
const a4 = (c: BuffCtx) => (ascOf(c.member(c.owner)) >= 4 ? { dmg_: Math.min(4, num(c.cond('a4Stacks'))) * scalar(sp, 'passive2', 1) } : {})

function sturm(id: string, en: string, ru: string, i: number, move: Move, anemo: boolean, factor = 1, enabled?: HitDef['enabled']): HitDef[] {
  // the PHEC version exists once per element so the hit can carry the right element; only the party's one is enabled
  const eles: Element[] = anemo ? ['anemo'] : [...PHEC, 'physical']
  return eles.map((e) => ({
    id: anemo ? id : `${id}_${e}`, label: t(`${en}${anemo ? '' : ` (${e})`}`, `${ru}${anemo ? '' : ` (${e})`}`),
    talent: 'skill' as const, element: e, move, kind: { type: 'talent' as const, scaling: { atk: S[i] } },
    special: (c: BuffCtx) => sturmMult(c) * factor, extra: a4,
    enabled: (c: BuffCtx) => (anemo || phec(c) === e) && (enabled ? enabled(c) : true),
  }))
}
const c1 = (c: BuffCtx) => c.member(c.owner).constellation >= 1

export const Varka: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    { id: 'skill', label: t('Skill DMG', 'Урон навыка'), talent: 'skill', element: 'anemo', move: 'skill', kind: { type: 'talent', scaling: { atk: S[0] } } },
    ...sturm('N1', 'Sturm N1', 'Штурм: обычная 1', 2, 'normal', false),
    ...sturm('N2a', 'Sturm N2 (1)', 'Штурм: обычная 2 (1)', 4, 'normal', true),
    ...sturm('N2b', 'Sturm N2 (2)', 'Штурм: обычная 2 (2)', 3, 'normal', false),
    ...sturm('N3a', 'Sturm N3 (1)', 'Штурм: обычная 3 (1)', 6, 'normal', true),
    ...sturm('N3b', 'Sturm N3 (2)', 'Штурм: обычная 3 (2)', 5, 'normal', false),
    ...sturm('N4a', 'Sturm N4 (1)', 'Штурм: обычная 4 (1)', 7, 'normal', false),
    ...sturm('N4b', 'Sturm N4 (2)', 'Штурм: обычная 4 (2)', 8, 'normal', true),
    ...sturm('N5a', 'Sturm N5 (1)', 'Штурм: обычная 5 (1)', 9, 'normal', false),
    ...sturm('N5b', 'Sturm N5 (2)', 'Штурм: обычная 5 (2)', 10, 'normal', true),
    ...sturm('CAa', 'Sturm Charged (1)', 'Штурм: заряженная (1)', 11, 'charged', false),
    ...sturm('CAb', 'Sturm Charged (2)', 'Штурм: заряженная (2)', 12, 'charged', true),
    ...sturm('fourWinds1', "Four Winds' Ascension (1)", 'Восхождение четырёх ветров (1)', 13, 'skill', false),
    ...sturm('fourWinds2', "Four Winds' Ascension (2)", 'Восхождение четырёх ветров (2)', 14, 'skill', true),
    ...sturm('azure1', 'Azure Devour (1, each)', 'Лазурное поглощение (1, каждый)', 15, 'charged', false),
    ...sturm('azure2', 'Azure Devour (2, each)', 'Лазурное поглощение (2, каждый)', 16, 'charged', true),
    ...sturm('c1azure1', 'C1: extra Azure Devour (1)', 'C1: доп. поглощение (1)', 15, 'charged', false, scalar(sp, 'constellation1', 0), c1),
    ...sturm('c1azure2', 'C1: extra Azure Devour (2)', 'C1: доп. поглощение (2)', 16, 'charged', true, scalar(sp, 'constellation1', 0), c1),
    // (without a Pyro/Hydro/Electro/Cryo party member the first hit is Anemo too: gcsim varka/burst.go)
    ...[...PHEC, 'physical' as const].map((e): HitDef => ({
      id: `burst1_${e}`, label: t(`Burst 1-Hit (${e === 'physical' ? 'anemo' : e})`, `Взрыв, удар 1 (${e === 'physical' ? 'anemo' : e})`), talent: 'burst', element: e === 'physical' ? 'anemo' : e, move: 'burst',
      kind: { type: 'talent', scaling: { atk: B[0] } }, enabled: (c) => phec(c) === e,
    })),
    { id: 'burst2', label: t('Burst 2-Hit', 'Взрыв, удар 2'), talent: 'burst', element: 'anemo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
    { id: 'c2', label: t('C2: 800% ATK Anemo hit', 'C2: анемо удар 800% атаки'), talent: 'skill', element: 'anemo', move: 'other',
      kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, 'constellation2', 0) * (stats.atk ?? 0) }, enabled: (c) => c.member(c.owner).constellation >= 2 },
  ],
  buffs: [
    HEXEREI_TOGGLE,
    { id: 'a1', label: t('A1: Anemo and PHEC DMG from ATK', 'A1: анемо и элементальный урон от атаки'), target: 'self', minAsc: 1,
      value: (c) => {
        const e = phec(c)
        if (e === 'physical') return {}
        const v = Math.min(scalar(sp, 'passive1', 1), scalar(sp, 'passive1', 0) * (c.premod[c.owner].atk ?? 0) / 1000)
        return { anemo_dmg_: v, [`${e}_dmg_`]: v }
      } },
    { id: 'a4', label: t('A4: Sturm und Drang DMG +7.5% per stack', 'A4: урон Штурма +7.5% за стак'), target: 'self',
      cond: { id: 'a4Stacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 4, default: 4 },
      value: (c) => (c.member(c.owner).constellation >= 6 && ascOf(c.member(c.owner)) >= 4
        ? { critDMG_: Math.min(4, num(c.cond('a4Stacks'))) * scalar(sp, 'constellation6', 1) } : {}) },
    { id: 'c4', label: t('C4: party Anemo and swirled-element DMG +20%', 'C4: анемо и рассеянный урон отряда +20%'), target: 'team', minConst: 4,
      cond: { id: 'c4Swirl', label: t('After a Swirl (10s)', 'После рассеивания (10 с)'), kind: 'toggle', default: true },
      value: (c) => { const e = phec(c); const v = scalar(sp, 'constellation4', 0); return { anemo_dmg_: v, ...(e !== 'physical' ? { [`${e}_dmg_`]: v } : {}) } } },
  ],
})
