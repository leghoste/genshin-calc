// Port of GO libs/gi/sheets/src/Characters/Mona/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Mona.json'
import type { Kit } from '../engine/types'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, hexereiOn, HEXEREI_TOGGLE, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'burst', c5: 'skill' } as const
// GO dm.burst[6]: Omen DMG bonus for the party; passive2: Hydro DMG + 20% of ER; C1 Electro-Charged/Lunar-Charged/Swirl
// (Hydro)/Vaporize +15% vs Omen enemies; C4 party CRIT Rate +15% vs Omen enemies; C6 Charged DMG +60% per stack (3)
export const Mona: Kit = extendGeneric(data, {
  buffs: [
    { id: 'omen', label: t('Omen: party DMG bonus', 'Предзнаменование: бонус урона отряду'), target: 'team',
      cond: { id: 'Omen', label: t('Enemy has Omen', 'На враге предзнаменование'), kind: 'toggle', default: true },
      value: (c) => {
        const out: Record<string, number> = { dmg_: at(B[6], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) }
        if (c.member(c.owner).constellation >= 4) out.critRate_ = scalar(sp, 'constellation4', 1)
        if (c.member(c.owner).constellation >= 1) { const v = scalar(sp, 'constellation1', 0); Object.assign(out, { electrocharged_dmg_: v, lunarcharged_dmg_: v, swirl_dmg_: v, vaporize_dmg_: v }) }
        return out
      } },
    { id: 'a4', label: t('A4: Hydro DMG + 20% of Energy Recharge', 'A4: гидро урон + 20% ВЭ'), target: 'self', minAsc: 4,
      value: (c) => ({ hydro_dmg_: scalar(sp, 'passive2', 1) * ownerTotal(c, 'enerRech_') }) },
    { id: 'c6', label: t('C6: Charged DMG +60% per stack', 'C6: урон заряженной +60% за стак'), target: 'self', minConst: 6,
      cond: { id: 'RhetoricsOfCalamitas', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => ({ charged_dmg_: Math.min(3, num(c.cond('RhetoricsOfCalamitas'))) * scalar(sp, 'constellation6', 1) }) },
    HEXEREI_TOGGLE,
    { id: 'hexVape', label: t("Hexerei: others' Vaporize +5% per Astral Glow stack", 'Ведьмовство: пар союзников +5% за стак сияния'), target: 'others',
      cond: { id: 'lockStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => (hexereiOn(c) ? { vaporize_dmg_: Math.min(3, num(c.cond('lockStacks'))) * scalar(sp, 'lockedPassive', 2) } : {}) },
  ],
})
