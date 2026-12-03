// How many times each substat of an artifact rolled, read from its values: a substat's value is a sum of its rolls,
// each one of the four tiers of its rarity (data/artifactStats.json `sub`), and the piece has had as many rolls in all
// as it started with substats (3 or 4 at 5★, one fewer per star below) plus one per four levels. When more than one
// split of that budget fits the values, the first one is shown and the substats that differ say what else they could be.
import artifactStats from '../../data/artifactStats.json'
import type { LibArt } from './types'

const SUB = (artifactStats as unknown as { sub: Record<string, Record<string, number[]>> }).sub

/** the counts one value can be: n rolls of the tiers sum to it (with the rounding the game shows) */
export function rollCounts(rarity: number, key: string, value: number): number[] {
  const tiers = SUB[String(rarity)]?.[key]
  if (!tiers || !(value > 0)) return []
  const pct = key.endsWith('_')
  const lo = tiers[0] * (pct ? 100 : 1), hi = tiers[tiers.length - 1] * (pct ? 100 : 1)
  // the game rounds what it shows: a tenth for percentages, a unit for flat stats
  const slack = pct ? 0.06 : 0.6
  const out: number[] = []
  for (let n = 1; n <= 6; n++) if (value >= n * lo - slack && value <= n * hi + slack) out.push(n)
  return out
}

export interface Rolls {
  /** rolls per substat, in the piece's order */
  n: number[]
  /** the other counts a substat could have, when another split fits too */
  alt: number[][]
}

/** the rolls of a piece's substats; null when its values fit no split (an odd or hand-typed piece) */
export function rollsOf(a: Pick<LibArt, 'rarity' | 'level' | 'substats'>): Rolls | null {
  const opts = a.substats.map((s) => rollCounts(a.rarity, s.key, s.value))
  if (!opts.length || opts.some((o) => !o.length)) return null
  const startMax = Math.max(1, a.rarity - 1)
  const ups = Math.floor(a.level / 4)
  // the totals a piece can have: it started with startMax - 1 or startMax substats (a missing one comes with the first
  // upgrade that finds a free place)
  const totals = new Set([startMax - 1 + ups, startMax + ups])
  const fits: number[][] = []
  const walk = (i: number, acc: number[], sum: number) => {
    if (fits.length > 64) return
    if (i === opts.length) { if (totals.has(sum)) fits.push(acc); return }
    for (const n of opts[i]) walk(i + 1, [...acc, n], sum + n)
  }
  walk(0, [], 0)
  if (!fits.length) return null
  const n = fits[0]
  const alt = n.map((_, i) => [...new Set(fits.map((f) => f[i]))].filter((x) => x !== n[i]).sort((x, y) => x - y))
  return { n, alt }
}
