// Port of GO libs/gi/sheets/src/Characters/Fischl/index.tsx (without the Hexerei "Homework" locked passive).
import data from '../../data/characters/Fischl.json'
import type { HitDef, Kit, Move } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const boosts = { c3: 'skill', c5: 'burst' } as const
// GO dm.skill: 0 Oz attack, 1 summoning (+200% ATK at C2); passive1: Oz strikes a fully-charged arrow for 152.7%;
// passive2: Oz hit on Electro reactions 80% ATK; C1 Physical 22% ATK; C4 Burst extra 222% ATK; C6 Oz extra 30% ATK
const flat = (id: string, en: string, ru: string, key: string, i: number, talent: 'auto' | 'skill' | 'burst', move: Move, ele: HitDef['element'], enabled: HitDef['enabled']): HitDef => ({
  id, label: t(en, ru), talent, element: ele, move, kind: { type: 'talent', scaling: ({ stats }) => scalar(sp, key, i) * (stats.atk ?? 0) }, enabled,
})

export const Fischl: Kit = extendGeneric(data, {
  drop: ['skill1'],
  hits: [
    { id: 'summon', label: t('Summoning DMG', 'Урон призыва'), talent: 'skill', element: 'electro', move: 'skill', kind: { type: 'talent', scaling: { atk: S[1] } },
      // C2 adds 200% ATK to the summoning hit
      special: (c) => { if (c.member(c.owner).constellation < 2) return 1; const mv = at(S[1], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner])); return (mv + scalar(sp, 'constellation2', 0)) / mv } },
    { id: 'a1', label: t('A1: Oz joint shot (152.7% of a fully-charged shot)', 'A1: совместный выстрел Оза (152.7% заряженного)'), talent: 'auto', element: 'electro', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[6] } }, special: () => scalar(sp, 'passive1', 0), enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 },
    flat('a4', 'A4: Oz strike on Electro reactions (80% ATK)', 'A4: удар Оза при электро реакциях (80% атаки)', 'passive2', 0, 'skill', 'skill', 'electro', (c) => ascensionFor(c.member(c.owner).level) >= 4),
    flat('c1', 'C1: Oz follow-up (22% ATK)', 'C1: добивание Оза (22% атаки)', 'constellation1', 0, 'auto', 'normal', 'physical', (c) => c.member(c.owner).constellation >= 1),
    flat('c4', 'C4: Burst extra hit (222% ATK)', 'C4: доп. удар взрыва (222% атаки)', 'constellation4', 0, 'burst', 'burst', 'electro', (c) => c.member(c.owner).constellation >= 4),
    flat('c6', 'C6: Oz extra hit (30% ATK)', 'C6: доп. удар Оза (30% атаки)', 'constellation6', 0, 'skill', 'skill', 'electro', (c) => c.member(c.owner).constellation >= 6),
  ],
  buffs: [],
})
