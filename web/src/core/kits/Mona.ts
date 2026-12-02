// Port of GO libs/gi/sheets/src/Characters/Mona/index.tsx (incl. the Hexerei "Secret Rite" locked passive).
import data from '../../data/characters/Mona.json'
import type { BuffCtx, Kit } from '../engine/types'
import { HEXEREI } from '../engine/aggregate'
import { at, extendGeneric, hitTalentLevel, num, ownerTotal, scalar, t, hexereiOn, HEXEREI_TOGGLE, type SkillParam } from './util'

const sp = data.skillParam as unknown as SkillParam
const B = sp.burst
const boosts = { c3: 'burst', c5: 'skill' } as const
// GO dm.burst[6]: Omen DMG bonus for the party; passive2: Hydro DMG + 20% of ER; C1 Electro-Charged/Lunar-Charged/Swirl
// (Hydro)/Vaporize +15% vs Omen enemies; C4 party CRIT Rate +15% vs Omen enemies; C6 Charged DMG +60% per stack (3)
const c1 = (c: BuffCtx): Record<string, number> => {
  const v = scalar(sp, 'constellation1', 0) * (num(c.cond('lockHomework')) && (c.cond('c1OffField') ?? c.target !== c.team.active) ? 1.6 : 1)
  return { electrocharged_dmg_: v, lunarcharged_dmg_: v, swirl_dmg_: v, vaporize_dmg_: v }
}
export const Mona: Kit = extendGeneric(data, {
  // C6 after Witch's Homework: her Charged Attack deals 200% of its DMG to an enemy with an Omen or in the Bubble
  // (the constellation's last value in the game data; gcsim mona/cons.go c6HexInit). A rotation may tell it per hit: c6HexHit
  patch: { auto4: { special: (c) => (c.member(c.owner).constellation >= 6 && num(c.cond('lockHomework')) && (c.cond('c6HexHit') ?? num(c.cond('Omen'))) ? 1 + scalar(sp, 'constellation6', 4) : 1) } },
  buffs: [
    { id: 'omen', label: t('Omen: party DMG bonus', 'Предзнаменование: бонус урона отряду'), target: 'team',
      cond: { id: 'Omen', label: t('Enemy has Omen', 'На враге предзнаменование'), kind: 'toggle', default: true },
      value: (c) => {
        const out: Record<string, number> = { dmg_: at(B[6], hitTalentLevel(c.member(c.owner), boosts, 'burst', c.total[c.owner])) }
        // Witch's Homework rewrites her constellations (her own homework is enough, no second Hexerei character needed):
        // C1 at 160% for a party member off the field (a rotation says where the hitter stood as the reaction came, c1OffField, and whether the hitter had the 8s effect yet, c1Active), C4 also CRIT DMG +15% for Hexerei characters
        const hex = !!num(c.cond('lockHomework'))
        if (c.member(c.owner).constellation >= 4) { out.critRate_ = scalar(sp, 'constellation4', 1); if (hex && HEXEREI.has(c.team.members[c.target].key)) out.critDMG_ = scalar(sp, 'constellation4', 1) }
        if (c.member(c.owner).constellation >= 1 && c.cond('c1Active') === undefined) Object.assign(out, c1(c))
        return out
      } },
    // (C1 lasts 8s on the member whose hit met the Omen, so it can outlive the Omen itself: a rotation that tells it
    // per hit, c1Active, is served here; otherwise it goes with the Omen above)
    { id: 'c1', label: t('C1: Hydro reactions +15% (8s after a hit on an Omen enemy)', 'C1: гидро реакции +15% (8 с после удара по врагу с предзнаменованием)'), target: 'team', minConst: 1,
      value: (c) => (c.cond('c1Active') === true ? c1(c) : {}) },
    { id: 'a4', label: t('A4: Hydro DMG + 20% of Energy Recharge', 'A4: гидро урон + 20% ВЭ'), target: 'self', minAsc: 4,
      value: (c) => ({ hydro_dmg_: scalar(sp, 'passive2', 1) * ownerTotal(c, 'enerRech_') }) },
    { id: 'c2hex', label: t("C2 (Witch's Homework): party EM +80 after her Charged Attack hits", 'C2 (задание ведьмы): МС отряда +80 после попадания её заряженной'), target: 'team', minConst: 2,
      cond: { id: 'c2Em', label: t('After her Charged Attack (12s)', 'После её заряженной (12 с)'), kind: 'toggle', default: true },
      value: (c) => (num(c.cond('lockHomework')) ? { eleMas: scalar(sp, 'constellation2', 4) } : {}) },
    { id: 'c6', label: t('C6: Charged DMG +60% per stack', 'C6: урон заряженной +60% за стак'), target: 'self', minConst: 6,
      cond: { id: 'RhetoricsOfCalamitas', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => ({ charged_dmg_: Math.min(3, num(c.cond('RhetoricsOfCalamitas'))) * scalar(sp, 'constellation6', 1) }) },
    HEXEREI_TOGGLE,
    { id: 'hexVape', label: t("Hexerei: others' Vaporize +5% per Astral Glow stack", 'Ведьмовство: пар союзников +5% за стак сияния'), target: 'others',
      cond: { id: 'lockStacks', label: t('Stacks', 'Стаки'), kind: 'stacks', max: 3, default: 3 },
      value: (c) => (hexereiOn(c) ? { vaporize_dmg_: Math.min(3, num(c.cond('lockStacks'))) * scalar(sp, 'lockedPassive', 2) } : {}) },
  ],
})
