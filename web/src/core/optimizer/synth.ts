// Synthetic artifact libraries for tests and benchmarks: pieces rolled the way the game rolls them (main stat odds per
// slot, 3 or 4 starting substats by weight, one upgrade every 4 levels, roll tiers 70/80/90/100%), from a seeded
// generator so a run is repeatable. Real libraries are not random (players keep the good pieces), so search times on
// these are an estimate of the hard case, not of a typical player.
import artifactStats from '../../data/artifactStats.json'
import type { LibArt, Slot } from '../library/types'

const SUB5 = (artifactStats as unknown as { sub: Record<string, Record<string, number[]>> }).sub['5']

/** mulberry32: a small seeded generator */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(r: () => number, w: [T, number][]): T {
  const sum = w.reduce((a, [, x]) => a + x, 0)
  let x = r() * sum
  for (const [v, p] of w) { x -= p; if (x <= 0) return v }
  return w[w.length - 1][0]
}

// main stat odds (game data as collected by the community; the KQM artifact guide's table)
const MAINS: Record<Slot, [string, number][]> = {
  flower: [['hp', 1]],
  plume: [['atk', 1]],
  sands: [['hp_', 26.68], ['atk_', 26.66], ['def_', 26.66], ['enerRech_', 10], ['eleMas', 10]],
  goblet: [['hp_', 19.25], ['atk_', 19.25], ['def_', 19], ['eleMas', 2.5], ...(['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro', 'physical'].map((e) => [`${e}_dmg_`, 5] as [string, number]))],
  circlet: [['hp_', 22], ['atk_', 22], ['def_', 22], ['critRate_', 10], ['critDMG_', 10], ['heal_', 10], ['eleMas', 4]],
}
const SUB_W: [string, number][] = [['hp', 6], ['atk', 6], ['def', 6], ['hp_', 4], ['atk_', 4], ['def_', 4], ['enerRech_', 4], ['eleMas', 4], ['critRate_', 3], ['critDMG_', 3]]
const SLOT_LIST: Slot[] = ['flower', 'plume', 'sands', 'goblet', 'circlet']

/** one 5★ piece at `level` (0..20), GOOD units (percent stats in percent) */
export function rollArtifact(r: () => number, setKey: string, slot: Slot, level = 20, id = ''): LibArt {
  const main = pick(r, MAINS[slot])
  const subs: { key: string; value: number }[] = []
  const four = r() < 0.2
  while (subs.length < (four ? 4 : 3)) {
    const k = pick(r, SUB_W.filter(([s]) => s !== main && !subs.some((x) => x.key === s)))
    subs.push({ key: k, value: 0 })
  }
  const tier = () => Math.floor(r() * 4)
  const addRoll = (s: { key: string; value: number }) => { s.value += SUB5[s.key][tier()] }
  for (const s of subs) addRoll(s)
  let ups = Math.floor(level / 4)
  if (!four && ups > 0) { subs.push({ key: pick(r, SUB_W.filter(([s]) => s !== main && !subs.some((x) => x.key === s))), value: 0 }); addRoll(subs[3]); ups-- }
  for (let i = 0; i < ups; i++) addRoll(subs[Math.floor(r() * subs.length)])
  return {
    id, src: 'manual', updatedAt: 0, setKey, slotKey: slot, rarity: 5, level, mainStatKey: main,
    substats: subs.map((s) => ({ key: s.key, value: Math.round((s.key.endsWith('_') ? s.value * 100 : s.value) * 10) / 10 })),
  }
}

/** `n` pieces over `sets` (the first ones more often, as a player farms a few domains), most at +20 */
export function synthLibrary(n: number, sets: string[], seed = 1, unlevelled = 0.1): LibArt[] {
  const r = rng(seed)
  const setW = sets.map((s, i) => [s, 1 / (1 + i * 0.35)] as [string, number])
  const out: LibArt[] = []
  for (let i = 0; i < n; i++) {
    const level = r() < unlevelled ? 4 * Math.floor(r() * 5) : 20
    out.push(rollArtifact(r, pick(r, setW), SLOT_LIST[Math.floor(r() * 5)], level, `a${i}`))
  }
  return out
}
