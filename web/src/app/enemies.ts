// The enemy list (data/enemies.json, built by tools/enemies): RES per element and base HP where gcsim's catalog and
// Project Amber agree.
import data from '../data/enemies.json'
import type { Element, Enemy } from '../core/engine/types'

export interface EnemyData { id: number; gcsim: string; name: { en: string; ru: string }; type?: string; res: Record<Element, number>; hpBase: number; curve: string }
const D = data as unknown as { curves: Record<string, number[]>; enemies: EnemyData[] }
export const ENEMIES = D.enemies
export const enemyByKey = (k?: string) => (k ? ENEMIES.find((e) => e.gcsim === k) : undefined)

/** open-world HP at a level (Abyss and Theater multiply it by their own floor factors, which are not in the data) */
export const openWorldHp = (e: EnemyData, level: number) => e.hpBase * (D.curves[e.curve]?.[Math.min(Math.max(level, 1), D.curves[e.curve].length) - 1] ?? 1)

/** the enemy's RES as this site keeps it: the most common value as the base, the others per element */
export function enemyWith(base: Enemy, e: EnemyData | undefined): Enemy {
  if (!e) return { ...base, kind: undefined, resBy: undefined, res: 0.1 }
  const vals = Object.values(e.res)
  const common = vals.sort((a, b) => vals.filter((x) => x === b).length - vals.filter((x) => x === a).length)[0]
  const resBy = Object.fromEntries(Object.entries(e.res).filter(([, v]) => v !== common)) as Partial<Record<Element, number>>
  return { ...base, kind: e.gcsim, res: common, resBy: Object.keys(resBy).length ? resBy : undefined }
}
