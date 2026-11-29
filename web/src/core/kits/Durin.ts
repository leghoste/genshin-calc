// Port of GO libs/gi/sheets/src/Characters/Durin/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Durin.json'
import type { BuffCtx, HitDef, Kit } from '../engine/types'
import { ascensionFor } from '../stats'
import { extendGeneric, hexereiOn, HEXEREI_TOGGLE, num, ownerTotal, scalar, t, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const S = sp.skill
const B = sp.burst
// GO dm.skill: 0 Confirmation of Purity, 1..3 Denial of Darkness hits; dm.burst: 0..2 Purity hits, 3..5 Darkness hits,
// 6 Dragon of White Flame, 7 Dragon of Dark Decay. passive1: White form: Pyro RES −20% (and the reacting element's);
// Dark form: Vaporize/Melt DMG +40%. passive2: dragon hits ×(1 + 3% per 100 ATK, max +75%). C4 Burst DMG +40%;
// C6 Burst ignores 30% DEF (Dark +40% more)
const dark = (c: BuffCtx) => !!num(c.cond('darkForm'))
// Hexerei: Secret Rite raises the A1 effects by 75%
const a1x = (c: BuffCtx) => (hexereiOn(c) ? 1 + scalar(sp, 'lockedPassive', 0) : 1)
const dragonMult = (c: BuffCtx) => (ascensionFor(c.member(c.owner).level) >= 4 && num(c.cond('a4Stack'))
  ? 1 + Math.min(scalar(sp, 'passive2', 1), scalar(sp, 'passive2', 0) * ownerTotal(c, 'atk') / 100) : 1)
const c6 = (darkHit: boolean) => (c: BuffCtx) => (c.member(c.owner).constellation >= 6
  ? { enemyDefIgn_: scalar(sp, 'constellation6', 0) + (darkHit ? scalar(sp, 'constellation6', 3) : 0) } : {})
const hit = (id: string, en: string, ru: string, talent: 'skill' | 'burst', mv: number[], extra?: HitDef['extra'], special?: HitDef['special'], enabled?: HitDef['enabled']): HitDef => ({
  id, label: t(en, ru), talent, element: 'pyro', move: talent, kind: { type: 'talent', scaling: { atk: mv } }, extra, special, enabled,
})

export const Durin: Kit = extendGeneric(data, {
  dropTalents: ['skill', 'burst'],
  hits: [
    hit('purity', 'Skill: Confirmation of Purity', 'Навык: подтверждение чистоты', 'skill', S[0]),
    hit('denial1', 'Skill: Denial of Darkness 1', 'Навык: отрицание тьмы 1', 'skill', S[1]),
    hit('denial2', 'Skill: Denial of Darkness 2', 'Навык: отрицание тьмы 2', 'skill', S[2]),
    hit('denial3', 'Skill: Denial of Darkness 3', 'Навык: отрицание тьмы 3', 'skill', S[3]),
    hit('burstPurity1', 'Burst: Principle of Purity 1', 'Взрыв: принцип чистоты 1', 'burst', B[0], c6(false)),
    hit('burstPurity2', 'Burst: Principle of Purity 2', 'Взрыв: принцип чистоты 2', 'burst', B[1], c6(false)),
    hit('burstPurity3', 'Burst: Principle of Purity 3', 'Взрыв: принцип чистоты 3', 'burst', B[2], c6(false)),
    hit('burstDark1', 'Burst: Principle of Darkness 1', 'Взрыв: принцип тьмы 1', 'burst', B[3], c6(true)),
    hit('burstDark2', 'Burst: Principle of Darkness 2', 'Взрыв: принцип тьмы 2', 'burst', B[4], c6(true)),
    hit('burstDark3', 'Burst: Principle of Darkness 3', 'Взрыв: принцип тьмы 3', 'burst', B[5], c6(true)),
    hit('whiteDragon', 'Dragon of White Flame', 'Дракон белого пламени', 'burst', B[6], c6(false), dragonMult, (c) => !dark(c)),
    hit('decayDragon', 'Dragon of Dark Decay', 'Дракон тёмного тления', 'burst', B[7], c6(true), dragonMult, dark),
  ],
  buffs: [
    { id: 'form', label: t('Burst form: Dark (off = White)', 'Форма взрыва: тьма (выкл. = свет)'), target: 'self',
      cond: { id: 'darkForm', label: t('Dark form', 'Тёмная форма'), kind: 'toggle', default: false }, value: () => ({}) },
    { id: 'a1white', label: t('A1 (White): Pyro and reacting-element RES −20%', 'A1 (свет): сопротивление пиро и реагирующей стихии −20%'), target: 'team', minAsc: 1,
      cond: { id: 'a1White', label: t('After a reaction with the White dragon', 'После реакции с белым драконом'), kind: 'toggle', default: true },
      value: (c) => {
        if (dark(c)) return {}
        // Pyro RES and the RES of the element reacting with the White dragon (Dendro/Electro/Anemo/Geo members present;
        // gcsim durin-a1-<element>)
        const v = -scalar(sp, 'passive1', 0) * a1x(c)
        const out: Record<string, number> = { pyro_enemyRes_: v }
        for (const e of ['dendro', 'electro', 'anemo', 'geo']) if ((c.tally.element[e] ?? 0) >= 1) out[`${e}_enemyRes_`] = v
        return out
      } },
    { id: 'a1dark', label: t('A1 (Dark): Vaporize/Melt DMG +40%', 'A1 (тьма): урон пара/таяния +40%'), target: 'self', minAsc: 1,
      value: (c) => (dark(c) ? { vaporize_dmg_: scalar(sp, 'passive1', 2) * a1x(c), melt_dmg_: scalar(sp, 'passive1', 3) * a1x(c) } : {}) },
    { id: 'a4', label: t('A4: dragon DMG ×(1 + 3% per 100 ATK)', 'A4: урон дракона ×(1 + 3% за 100 атаки)'), target: 'self',
      cond: { id: 'a4Stack', label: t('Stacks gained', 'Стаки получены'), kind: 'toggle', default: true }, value: () => ({}) },
    HEXEREI_TOGGLE,
    { id: 'c4', label: t('C4: Burst DMG +40%', 'C4: урон взрыва +40%'), target: 'self', minConst: 4,
      value: () => ({ burst_dmg_: scalar(sp, 'constellation4', 2) }) },
  ],
})
