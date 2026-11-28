import type { Stats, StatsOut } from './types'

export function add(into: Stats, from: StatsOut, scale = 1): Stats {
  for (const [k, v] of Object.entries(from)) if (v !== undefined) into[k] = (into[k] ?? 0) + v * scale
  return into
}
