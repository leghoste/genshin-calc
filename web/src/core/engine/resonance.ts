// Elemental resonance (4-member parties). Values from the in-game descriptions (GO elementalResonance).
import type { Buff, Tally } from './types'

const t = (en: string, ru: string) => ({ en, ru })

export function resonanceBuffs(tally: Tally): Buff[] {
  const n = (e: string) => tally.element[e] ?? 0
  const total = Object.values(tally.element).reduce((a, b) => a + b, 0)
  if (total < 4) return []
  const out: Buff[] = []
  if (n('geo') >= 2) {
    // Game text (GO localization, Enduring Rock): active when protected by a shield OR when Moondrifts from
    // Lunar-Crystallize are nearby. gcsim (pkg/simulation/setup.go) applies +15% DMG to the active character
    // only, and the −20% Geo RES (15s) from damage the active character deals.
    const cond = {
      id: 'team.geoResonance',
      label: t('Shielded or Moondrifts nearby', 'Под щитом или рядом луноплавы'),
      kind: 'toggle' as const,
      default: true,
    }
    out.push(
      { id: 'geoResonanceDmg', label: t('Geo Resonance: +15% DMG (active character)', 'Гео-резонанс: +15% урона (активному)'), target: 'active', cond, value: () => ({ dmg_: 0.15 }) },
      { id: 'geoResonanceRes', label: t('Geo Resonance: −20% Geo RES', 'Гео-резонанс: −20% гео-сопротивления'), target: 'team', cond, value: () => ({ geo_enemyRes_: -0.2 }) },
    )
  }
  if (n('hydro') >= 2) out.push({ id: 'hydroResonance', label: t('Hydro Resonance: +25% HP', 'Гидро-резонанс: +25% HP'), target: 'team', value: () => ({ hp_: 0.25 }) })
  if (n('pyro') >= 2) out.push({ id: 'pyroResonance', label: t('Pyro Resonance: +25% ATK', 'Пиро-резонанс: +25% атаки'), target: 'team', value: () => ({ atk_: 0.25 }) })
  if (n('cryo') >= 2)
    out.push({
      id: 'cryoResonance', label: t('Cryo Resonance: +15% CRIT Rate vs Frozen/Cryo', 'Крио-резонанс: +15% шанса крита'), target: 'team',
      cond: { id: 'team.cryoAffected', label: t('Enemy Frozen or affected by Cryo', 'Враг под крио'), kind: 'toggle', default: true },
      value: () => ({ critRate_: 0.15 }),
    })
  if (n('dendro') >= 2) out.push({ id: 'dendroResonance', label: t('Dendro Resonance: +50 EM', 'Дендро-резонанс: +50 МС'), target: 'team', value: () => ({ eleMas: 50 }) })
  return out
}
