// Elemental resonance (4-member parties). Values from the in-game descriptions (GO elementalResonance).
import type { Buff, Tally } from './types'

const t = (en: string, ru: string) => ({ en, ru })

export function resonanceBuffs(tally: Tally): Buff[] {
  const n = (e: string) => tally.element[e] ?? 0
  const total = Object.values(tally.element).reduce((a, b) => a + b, 0)
  if (total < 4) return []
  const out: Buff[] = []
  if (n('geo') >= 2)
    out.push({
      // Both effects need the character to be protected by a shield.
      id: 'geoResonance', label: t('Geo Resonance (shielded): +15% DMG, −20% Geo RES', 'Гео-резонанс (под щитом): +15% урона, −20% гео-сопр.'),
      target: 'team',
      cond: { id: 'team.shielded', label: t('Protected by a shield', 'Под щитом'), kind: 'toggle', default: false },
      value: () => ({ dmg_: 0.15, geo_enemyRes_: -0.2 }),
    })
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
