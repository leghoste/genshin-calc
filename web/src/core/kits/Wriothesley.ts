// Port of GO libs/gi/sheets/src/Characters/Wriothesley/index.tsx (incl. the Revelation / Radiance: Stellar-Conduct locked passive).
import data from '../../data/characters/Wriothesley.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { at, extendGeneric, hitTalentLevel, num, RADIANCE_SC_TOGGLE, radianceScOn, REVELATION_TOGGLE, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const A = sp.auto
const S = sp.skill
const B = sp.burst
const boosts = { c3: 'auto', c5: 'burst' } as const
// GO dm.normal.hitArr = auto[0,1,2,4(×2),5], charged auto[6]; skill[0] Enhanced Repelling Fist multiplier on Normal Attacks;
// burst 0 skill DMG (×5), 1 Surging Blade. passive1 Rebuke: Charged Attack DMG +50% (C1: +150% more);
// passive2 ATK +6% per Prosecution Edict stack (5); C2 Burst DMG +40% per stack
const fist = (c: BuffCtx) => at(S[0], hitTalentLevel(c.member(c.owner), boosts, 'skill', c.total[c.owner]))
const edict = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 4 ? Math.min(5, Math.max(0, num(c.cond('a4EdictStacks')))) : 0)

const enhanced = (i: number, n: number, each = false): HitDef => ({
  id: `fistN${n}`, label: t(`Enhanced Repelling Fist N${n}${each ? ' (each)' : ''}`, `Усиленный кулак: обычная ${n}${each ? ' (каждый)' : ''}`),
  talent: 'auto', element: 'cryo', move: 'normal', kind: { type: 'talent', scaling: { atk: A[i] } }, special: fist,
  enabled: (c) => !!num(c.cond('skillActive')),
})

export const Wriothesley: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    enhanced(0, 1), enhanced(1, 2), enhanced(2, 3), enhanced(4, 4, true), enhanced(5, 5),
    { id: 'rebuke', label: t('A1: Rebuke: Vaulting Fist (Charged)', 'A1: Укор: прыжковый удар (заряженная)'), talent: 'auto', element: 'cryo', move: 'charged',
      kind: { type: 'talent', scaling: { atk: A[6] } }, enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && !radianceScOn(c),
      extra: (c) => {
        const m = c.member(c.owner)
        const out: Record<string, number> = { charged_dmg_: scalar(sp, 'passive1', 1) + (m.constellation >= 1 ? scalar(sp, 'constellation1', 1) : 0) }
        if (m.constellation >= 6) { out.charged_critRate_ = scalar(sp, 'constellation6', 0); out.charged_critDMG_ = scalar(sp, 'constellation6', 1) }
        return out
      } },
    // Revelation, Radiance: Stellar-Conduct (GO lockedPassive): N3/N5 Repelling Fists add 60%/80% of their Cryo DMG as
    // Stellar-Conduct, Luster: Vaulting Fist deals 100% of the Charged Attack as Stellar-Conduct; Stellar-Conduct DMG +30%
    ...[[2, 'N3', 4], [5, 'N5', 5]].map(([i, n, k]): HitDef => ({
      id: `fist${n}Sc`, label: t(`Repelling Fist ${n}: Stellar-Conduct`, `Кулак ${n}: звёздная проводимость`), talent: 'auto', element: 'cryo', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'cryo', scaling: { atk: A[i as number] } },
      special: (c) => fist(c) * (1 + scalar(sp, 'lockedPassive', k as number)),
      enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && radianceScOn(c) && !!num(c.cond('skillActive')),
    })),
    { id: 'luster', label: t('A1: Luster: Vaulting Fist (Stellar-Conduct)', 'A1: Сияние: прыжковый удар (звёздная проводимость)'), talent: 'auto', element: 'cryo', move: 'other',
      kind: { type: 'stellarDirect', stellar: 'stellarconduct', resist: 'cryo', scaling: { atk: A[6] } },
      enabled: (c) => ascensionFor(c.member(c.owner).level) >= 1 && radianceScOn(c) },
    { id: 'burst', label: t('Burst: skill DMG (each of 5)', 'Взрыв: урон навыка (каждый из 5)'), talent: 'burst', element: 'cryo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[0] } } },
    { id: 'blade', label: t('Burst: Surging Blade', 'Взрыв: волнующий клинок'), talent: 'burst', element: 'cryo', move: 'burst', kind: { type: 'talent', scaling: { atk: B[1] } } },
  ],
  buffs: [
    REVELATION_TOGGLE,
    RADIANCE_SC_TOGGLE,
    { id: 'revSc', label: t('Revelation: Stellar-Conduct DMG +30%', 'Откровение: урон звёздной проводимости +30%'), target: 'self', minAsc: 1,
      value: (c) => (radianceScOn(c) ? { stellarconduct_dmg_: scalar(sp, 'lockedPassive', 3) } : {}) },
    { id: 'skill', label: t('Icefang Rush: Enhanced Repelling Fist', 'Рывок ледяного клыка: усиленный кулак'), target: 'self',
      cond: { id: 'skillActive', label: t('In Icefang Rush', 'В рывке ледяного клыка'), kind: 'toggle', default: true }, value: () => ({}) },
    { id: 'a4', label: t('A4: Prosecution Edict (ATK +6% per stack)', 'A4: эдикт обвинения (атака +6% за стак)'), target: 'self',
      cond: { id: 'a4EdictStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 5, default: 5 },
      value: (c) => {
        const n = edict(c)
        const out: Record<string, number> = { atk_: n * scalar(sp, 'passive2', 0) }
        if (c.member(c.owner).constellation >= 2) out.burst_dmg_ = n * scalar(sp, 'constellation2', 0)
        return out
      } },
  ],
})
