// The search for one member's best artifacts in a fixed scenario (concept doc, "Стратегия поиска"): branches by set
// configuration (four pieces of one set, or no 4-piece bonus), pieces that cannot reach the top list dropped by
// dominance, then branch and bound over the five slots on the compiled scenario. Damage never falls when a stat
// rises, so a partial build plus the best of every stat left in the remaining slots bounds everything below it.
// The search keeps the ten best builds that differ by at least one piece and says whether that list is proven or the
// time ran out (with how much better an unexplored build could be at most).
import type { Piece } from './pieces'
import type { SetCounts, SetScenario } from './scenario'
import { KQMS_SUB } from '../engine/kqms'

export interface Build {
  /** piece ids by slot (flower, plume, sands, goblet, circlet) */
  ids: string[]
  value: number
  counts: SetCounts
  /** the summed stats of the pieces (scenario keys) */
  v: Float64Array
  /** the weapon it was found with (index into the job's weapons), when the job tried several */
  weapon?: number
}

export interface SearchOptions {
  /** how many builds to keep (default 10) */
  top?: number
  /** stop after this many milliseconds (default: none) */
  budgetMs?: number
  /** minimum sums of the pieces' stats (scenario key index): the caller takes the rest of the stat off `min` */
  constraints?: { index: number; min: number }[]
  /** 4-piece sets to try (default: every set with pieces in four slots); [] = none */
  sets4?: string[]
  /** also try builds without a 4-piece bonus (default true) */
  free?: boolean
  /** a piece fixed in a slot (index into SLOTS -> piece id) */
  fixed?: Record<number, string>
  /** this worker's part of the work (worker w of W): the 4-piece sets are dealt out whole, so each worker compiles only
   * its own; the branch without a 4-piece bonus is shared unit by unit */
  part?: { w: number; W: number }
  /** an absolute deadline (performance.now() time), instead of budgetMs from the start */
  deadline?: number
  /** a build to start from (piece ids by slot: the member's own), so the list is never worse than it */
  seed?: string[]
  /** called now and then with the search so far */
  onProgress?: (p: Progress) => void
  /** the K-th value the list must beat from the start (another worker's), and a way to learn of better ones */
  threshold?: () => number
}

export interface Progress { evals: number; ms: number; done: number; units: number; best?: number }

export interface SearchResult {
  builds: Build[]
  /** proved: no build outside the list is better; timeout: the time ran out */
  status: 'proved' | 'timeout'
  /** timeout: the most an unexplored build could exceed the best found by (fraction) */
  gap?: number
  evals: number
  ms: number
  /** pieces left per slot after dominance, summed over branches (for the record) */
  kept: number
}

export interface Branch {
  id: string
  /** 4-piece set, or undefined for the branch without one */
  four?: string
  lists: Piece[][]
  /** slots in search order (lists are in this order) */
  order: number[]
  /** per depth, the sums over the open slots of each stat's highest and lowest value there */
  sufMax: Float64Array[]
  sufMin: Float64Array[]
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export function prepareSearch(sc: SetScenario, pool: Piece[], opt: SearchOptions = {}): Prepared {
  const t0 = now()
  const top = opt.top ?? 10
  const K = sc.keys.length
  let evals = 0
  const bySlot: Piece[][] = [[], [], [], [], []]
  for (const p of pool) if (p.slot >= 0) bySlot[p.slot].push(p)
  for (const [s, id] of Object.entries(opt.fixed ?? {})) bySlot[Number(s)] = bySlot[Number(s)].filter((p) => p.id === id)
  const empty = bySlot.some((l) => !l.length)
  if (empty) for (const l of bySlot) l.length = 0

  // the reference point for weights and significance: every slot's average piece
  const mean = new Float64Array(K)
  for (const l of bySlot) for (const p of l) for (let i = 0; i < K; i++) mean[i] += p.v[i] / l.length
  const significant = empty ? [] : significantKeys(sc, mean, opt.constraints?.map((c) => c.index) ?? [])

  // branches
  const sets = [...new Set(pool.map((p) => p.set))]
  const sets4 = empty ? [] : (opt.sets4 ?? sets).filter((s) => bySlot.filter((l) => l.some((p) => p.set === s)).length >= 4)
  const branches: Branch[] = []
  const part = opt.part ?? { w: 0, W: 1 }
  for (const [fi, F] of sets4.entries()) {
    if (fi % part.W !== part.w) continue
    // the fifth piece off the set in one slot, or all five on it
    for (let off = -1; off < 5; off++) {
      const lists = bySlot.map((l, s) => l.filter((p) => (s === off ? p.set !== F : p.set === F)))
      if (lists.some((l) => !l.length)) continue
      branches.push(prepareBranch(sc, `${F}:4/${off}`, F, lists, significant, top, () => evals++))
    }
  }
  if (opt.free !== false && !empty) branches.push(prepareBranch(sc, 'free', undefined, bySlot.map((l) => l.slice()), significant, top, () => evals++))
  const kept = branches.reduce((a, b) => a + b.lists.reduce((x, l) => x + l.length, 0), 0)

  // the list
  const builds: Build[] = []
  const kth = () => Math.max(builds.length >= top ? builds[builds.length - 1].value : -Infinity, opt.threshold?.() ?? -Infinity)
  const offer = (value: number, picks: Piece[], counts: SetCounts, v: Float64Array) => {
    if (builds.length >= top && value <= builds[builds.length - 1].value) return
    const ids: string[] = []
    for (const p of picks) ids[p.slot] = p.id
    const key = ids.join('|')
    if (builds.some((x) => x.ids.join('|') === key)) return
    const b: Build = { ids, value, counts: { ...counts }, v: v.slice() }
    let i = builds.length
    while (i > 0 && builds[i - 1].value < value) i--
    builds.splice(i, 0, b)
    if (builds.length > top) builds.pop()
  }

  // static 2-piece extras: the two largest per key over the sets that can still make one
  const statics = [...sc.static2.entries()]
  const top2 = (ok: (s: string) => boolean, out: Float64Array) => {
    out.fill(0)
    const a = new Float64Array(K), b = new Float64Array(K)
    for (const [s, v] of statics) {
      if (!ok(s)) continue
      for (let i = 0; i < K; i++) { const x = v[i]; if (x > a[i]) { b[i] = a[i]; a[i] = x } else if (x > b[i]) b[i] = x }
    }
    for (let i = 0; i < K; i++) out[i] = a[i] + b[i]
    return out
  }
  const extraAll = top2(() => true, new Float64Array(K))
  const dyn = [...sc.dynamic2]

  // work units: a branch and its first slot's piece, best bound first
  const units: Unit[] = []
  const ex = new Float64Array(K), lo = new Float64Array(K), hi = new Float64Array(K)
  const pools: NodeBound[] = Array.from({ length: 6 }, () => ({ best: 0, top: 0, base: new Float64Array(8), us: [], nv: 0 }))
  for (const br of branches) {
    // (the shared branch: this worker's every W-th first piece, by the surrogate's order)
    br.lists[0].forEach((p, i) => { if (br.four || i % part.W === part.w) units.push({ br, first: i, bound: boundOf(br, p.v, 1, { [p.set]: 1 }) }) })
  }
  units.sort((a, b) => b.bound - a.bound)

  // a first answer: in the most promising branch, every slot's best piece by the weights
  for (const br of branches.slice().sort((a, b) => bestBound(b) - bestBound(a)).slice(0, 3)) {
    const picks = br.lists.map((l) => l[0])
    const counts: SetCounts = {}
    for (const p of picks) counts[p.set] = (counts[p.set] ?? 0) + 1
    if (!br.four && Object.values(counts).some((n) => n >= 4)) continue
    const v = new Float64Array(K)
    for (const p of picks) for (let k = 0; k < K; k++) v[k] += p.v[k]
    if (!meets(v, counts)) continue
    offer(exactOf(counts, v), picks, counts, v)
  }
  function bestBound(br: Branch) { return units.find((u) => u.br === br)?.bound ?? -Infinity }
  if (opt.seed?.length === 5) {
    const picks = opt.seed.map((id) => pool.find((p) => p.id === id))
    if (picks.every((p): p is Piece => !!p)) {
      const counts: SetCounts = {}
      for (const p of picks) counts[p.set] = (counts[p.set] ?? 0) + 1
      const v = new Float64Array(K)
      for (const p of picks) for (let k = 0; k < K; k++) v[k] += p.v[k]
      if (meets(v, counts)) offer(exactOf(counts, v), picks, counts, v)
    }
  }

  // (a constraint counts the fixed 2-piece stats of every set the build has two of, compiled or not: Emblem's ER
  // under its 4-piece bonus too)
  function meets(v: Float64Array, counts: SetCounts) {
    if (!opt.constraints?.length) return true
    for (const c of opt.constraints) {
      let x = v[c.index]
      for (const [set, n] of Object.entries(counts)) if (n >= 2) x += sc.static2.get(set)?.[c.index] ?? 0
      if (x < c.min - 1e-12) return false
    }
    return true
  }
  function exactOf(counts: SetCounts, v: Float64Array) { evals++; return sc.exact(counts, v) }

  /** Bounds for every completion of a partial build whose pieces sum to `a`, the slots from `d` on still open, per set
   * variant still possible: the damage at the box's top (every open stat at its best) and a linear bound c + u·v valid
   * over the box. `best` = the node's bound: the lower of the two, with the best piece per open slot for the weights.
   * The same linear data bound each child: base + u·p for the child's piece p (its own box lies inside this one). */
  interface NodeBound { best: number; top: number; base: Float64Array; us: Float64Array[]; nv: number }
  function variantsOf(br: Branch, d: number, counts: SetCounts): { variants: SetCounts[]; extra?: Float64Array } {
    if (br.four) return { variants: [{ [br.four]: 4 }] }
    const remaining = br.lists.length - d
    // the 2-piece bonuses still possible
    const can = (s: string) => (counts[s] ?? 0) + remaining >= 2
    const extra = remaining >= 2 ? extraAll : top2(can, ex)
    const dynOk = dyn.filter(can)
    const variants: SetCounts[] = [{}]
    for (const x of dynOk) variants.push({ [x]: 2 })
    for (let i = 0; i < dynOk.length; i++) for (let j = i + 1; j < dynOk.length; j++) variants.push({ [dynOk[i]]: 2, [dynOk[j]]: 2 })
    return { variants, extra }
  }
  function nodeBound(br: Branch, a: Float64Array, d: number, counts: SetCounts, out: NodeBound): NodeBound {
    const sMax = br.sufMax[d], sMin = br.sufMin[d]
    const { variants, extra } = variantsOf(br, d, counts)
    for (let k = 0; k < K; k++) { lo[k] = a[k] + sMin[k]; hi[k] = a[k] + sMax[k] + (extra ? extra[k] : 0) }
    if (out.base.length < variants.length) out.base = new Float64Array(variants.length)
    while (out.us.length < variants.length) out.us.push(new Float64Array(K))
    out.nv = variants.length
    out.best = -Infinity; out.top = -Infinity
    variants.forEach((sets, vi) => {
      evals++
      const uu = out.us[vi]
      const r = sc.compiled(sets).bounds(lo, hi, uu)
      // c + u·a + extras: what every child shares; then the open slots after the next one at their best for u
      let base = r.c
      for (let k = 0; k < K; k++) base += uu[k] * a[k] + (extra && uu[k] > 0 ? uu[k] * extra[k] : 0)
      for (let s2 = d + 1; s2 < br.lists.length; s2++) base += maxDot(uu, br.lists[s2])
      out.base[vi] = base
      const lin = base + (d < br.lists.length ? maxDot(uu, br.lists[d]) : 0)
      // (a hair above, for the sums' rounding)
      const b = Math.min(r.top, lin) * (1 + 1e-9)
      if (b > out.best) out.best = b
      if (r.top > out.top) out.top = r.top
    })
    return out
  }
  function maxDot(uu: Float64Array, list: Piece[]) {
    let m = -Infinity
    for (const p of list) { let x = 0; for (let k = 0; k < K; k++) x += uu[k] * p.v[k]; if (x > m) m = x }
    return m
  }
  function boundOf(br: Branch, a: Float64Array, d: number, counts: SetCounts): number { return nodeBound(br, a, d, counts, pools[5]).best }

  // depth-first search of one unit: a node bounds itself, then visits its children in the order of the bound they
  // inherit from it, and stops at the first one that cannot beat the list
  let stopped = false
  const deadline = opt.deadline ?? (opt.budgetMs !== undefined ? t0 + opt.budgetMs : Infinity)
  const runUnit = (u: Unit) => {
    const br = u.br, L = br.lists, n = L.length
    const suffix = br.sufMax
    const acc = Array.from({ length: n + 1 }, () => new Float64Array(K))
    const picks: Piece[] = []
    const counts: SetCounts = {}
    const constraints = opt.constraints ?? []
    const fourExtra = br.four ? sc.static2.get(br.four) : undefined
    const scores = Array.from({ length: n }, (_, d) => new Float64Array(L[d].length))
    const orders = Array.from({ length: n }, (_, d) => Array.from(L[d], (_, j) => j))
    const take = (d: number, p: Piece) => {
      const c = (counts[p.set] ?? 0) + 1
      if (!br.four && c >= 4) return false
      const a = acc[d], b = acc[d + 1]
      for (let k = 0; k < K; k++) b[k] = a[k] + p.v[k]
      counts[p.set] = c
      picks[d] = p
      return true
    }
    const drop = (p: Piece) => { const c = counts[p.set] - 1; if (c) counts[p.set] = c; else delete counts[p.set] }
    const feasible = (d: number) => {
      if (!constraints.length || d >= n) return true
      const s2 = suffix[d], b = acc[d]
      for (const ct of constraints) if (b[ct.index] + s2[ct.index] + extraAll[ct.index] + (fourExtra?.[ct.index] ?? 0) < ct.min - 1e-12) return false
      return true
    }
    const visit = (d: number) => {
      if (stopped) return
      if (d === n) {
        if (!br.four && Object.values(counts).some((x) => x >= 4)) return
        if (!meets(acc[n], counts)) return
        const val = exactOf(counts, acc[n])
        if (val > kth()) offer(val, picks, counts, acc[n])
        if ((evals & 255) === 0 && now() > deadline) stopped = true
        return
      }
      if (!feasible(d)) return
      const nb = nodeBound(br, acc[d], d, counts, pools[d])
      if (nb.best <= kth()) return
      if ((evals & 255) === 0 && now() > deadline) { stopped = true; return }
      // each child's inherited bound: the best variant's base + u·p, never above the node's top
      const list = L[d], sc0 = scores[d], ord = orders[d]
      for (let j = 0; j < list.length; j++) {
        let x = -Infinity
        for (let vi = 0; vi < nb.nv; vi++) {
          const uu = nb.us[vi]
          let y = nb.base[vi]
          for (let k = 0; k < K; k++) y += uu[k] * list[j].v[k]
          if (y > x) x = y
        }
        sc0[j] = Math.min(x, nb.top) * (1 + 1e-9)
      }
      ord.sort((p, q) => sc0[q] - sc0[p])
      for (const j of ord) {
        if (sc0[j] <= kth()) break
        const p = list[j]
        if (!take(d, p)) continue
        visit(d + 1)
        drop(p)
        if (stopped) return
      }
    }
    // the unit's own first piece
    const p0 = L[0][u.first]
    if (take(0, p0)) { visit(1); drop(p0) }
  }

  const state: Prepared = {
    units,
    builds,
    kth,
    kept,
    get evals() { return evals },
    get stopped() { return stopped },
    /** run unit i to its end (or the deadline); true when it was run or skipped by its bound, false when stopped */
    run(i: number) {
      const u = units[i]
      if (stopped) return false
      if (u.bound <= kth()) return true
      runUnit(u)
      return !stopped
    },
    t0,
  }
  return state
}

/** the search's work, prepared: units (a branch and its first slot's piece, best bound first) run one by one, so a
 * worker can take every n-th and learn of other workers' results between them */
export interface Prepared {
  units: Unit[]
  builds: Build[]
  kth: () => number
  kept: number
  readonly evals: number
  readonly stopped: boolean
  run: (i: number) => boolean
  t0: number
}
export interface Unit { br: Branch; first: number; bound: number }

export function searchBuilds(sc: SetScenario, pool: Piece[], opt: SearchOptions = {}): SearchResult {
  const s = prepareSearch(sc, pool, opt)
  let gapBound = -Infinity, done = 0
  s.units.forEach((u, i) => {
    if (s.stopped) { gapBound = Math.max(gapBound, u.bound); return }
    if (s.run(i)) done++
    else gapBound = Math.max(gapBound, u.bound)
    opt.onProgress?.({ evals: s.evals, ms: now() - s.t0, done, units: s.units.length, best: s.builds[0]?.value })
  })
  const best = s.builds[0]?.value
  return {
    builds: s.builds,
    status: s.stopped ? 'timeout' : 'proved',
    gap: s.stopped && best ? Math.max(0, gapBound / best - 1) : undefined,
    evals: s.evals,
    ms: now() - s.t0,
    kept: s.kept,
  }
}

/** per depth, the sum over the remaining slots of each stat's best value there */
function suffixOf(lists: Piece[][], K: number, kind: 'max' | 'min'): Float64Array[] {
  const n = lists.length
  const out = Array.from({ length: n + 1 }, () => new Float64Array(K))
  for (let d = n - 1; d >= 0; d--) {
    const m = new Float64Array(K).fill(kind === 'max' ? 0 : Infinity)
    for (const p of lists[d]) for (let k = 0; k < K; k++) if (kind === 'max' ? p.v[k] > m[k] : p.v[k] < m[k]) m[k] = p.v[k]
    for (let k = 0; k < K; k++) out[d][k] = out[d + 1][k] + (Number.isFinite(m[k]) ? m[k] : 0)
  }
  return out
}

/** stats whose change moves the damage at some reference point (or that a constraint names): only these decide
 * whether one piece is at least as good as another */
export function significantKeys(sc: SetScenario, mean: Float64Array, always: number[]): boolean[] {
  const K = sc.keys.length
  const base = new Float64Array(K)
  for (let k = 0; k < K; k++) base[k] = mean[k] * 5
  const probes = [base, new Float64Array(K), base.map((x, k) => x * 1.6 + (sc.keys[k].endsWith('_') ? 0.25 : sc.keys[k] === 'eleMas' ? 150 : 800))]
  const out = new Array<boolean>(K).fill(false)
  for (const k of always) out[k] = true
  const configs = [sc.compiled({})]
  for (const s of sc.dynamic2) configs.push(sc.compiled({ [s]: 2 }))
  for (const c of configs) for (const v of probes) {
    const d0 = c.evaluate(v)
    for (let k = 0; k < K; k++) {
      if (out[k]) continue
      const w = v.slice()
      w[k] += sc.keys[k].endsWith('_') ? 0.05 : sc.keys[k] === 'eleMas' ? 20 : 300
      if (c.evaluate(w) !== d0) out[k] = true
    }
  }
  return out
}

/** weights of the surrogate (T0): damage per unit of each stat at a point, by finite difference */
export function weightsAt(evaluate: (v: Float64Array) => number, v: Float64Array, keys: readonly string[]): Float64Array {
  const d0 = evaluate(v)
  const w = new Float64Array(keys.length)
  for (let k = 0; k < keys.length; k++) {
    const h = keys[k].endsWith('_') ? 0.01 : keys[k] === 'eleMas' ? 5 : 50
    const x = v.slice()
    x[k] += h
    w[k] = (evaluate(x) - d0) / h
  }
  return w
}

/** a branch's slot lists: dominated pieces dropped, slots ordered by spread, pieces by the surrogate */
function prepareBranch(sc: SetScenario, id: string, four: string | undefined, lists0: Piece[][], significant: boolean[], top: number, count: () => void): Branch {
  const K = sc.keys.length
  const c = four ? sc.compiled({ [four]: 4 }) : sc.compiled({})
  // surrogate weights at the branch's average build
  const ref = new Float64Array(K)
  for (const l of lists0) for (const p of l) for (let k = 0; k < K; k++) ref[k] += p.v[k] / l.length
  const w = weightsAt((v) => { count(); return c.evaluate(v) }, ref, sc.keys)
  const score = (p: Piece) => { let s = 0; for (let k = 0; k < K; k++) s += w[k] * p.v[k]; return s }
  // which set a piece's group is: its own where the set can matter here (a 2-piece bonus in the free branch), else any
  const matters = (s: string) => !four && (sc.dynamic2.has(s) || (sc.static2.get(s)?.some((x, k) => x && significant[k]) ?? false))
  const lists = lists0.map((l) => dominance(l, significant, top, (p) => `${matters(p.set) ? p.set : '*'}|${p.main}`).sort((a, b) => score(b) - score(a)))
  // slots with the widest spread of scores first: the bound tightens soonest
  const spread = lists.map((l) => (l.length ? score(l[0]) - score(l[l.length - 1]) : 0))
  const order = [0, 1, 2, 3, 4].sort((a, b) => spread[b] - spread[a])
  const ordered = order.map((s) => lists[s])
  return { id, four, lists: ordered, order, sufMax: suffixOf(ordered, K, 'max'), sufMin: suffixOf(ordered, K, 'min') }
}

/** drop a piece when `top` others of its group are at least as good in every significant stat (equal pieces: the
 * earlier one counts as better), since then any build with it has `top` better ones */
export function dominance(list: Piece[], significant: boolean[], top: number, group: (p: Piece) => string): Piece[] {
  const sig = significant.map((x, k) => (x ? k : -1)).filter((k) => k >= 0)
  const groups = new Map<string, Piece[]>()
  for (const p of list) { const g = group(p); const a = groups.get(g); if (a) a.push(p); else groups.set(g, [p]) }
  const out: Piece[] = []
  for (const g of groups.values()) {
    for (let i = 0; i < g.length; i++) {
      let beaten = 0
      for (let j = 0; j < g.length && beaten < top; j++) {
        if (i === j) continue
        let ge = true, gt = false
        for (const k of sig) { const a = g[j].v[k], b = g[i].v[k]; if (a < b) { ge = false; break } if (a > b) gt = true }
        if (ge && (gt || j < i)) beaten++
      }
      if (beaten < top) out.push(g[i])
    }
  }
  return out
}

/** what one more average roll of each substat is worth for a build: the share of damage it adds */
export function rollValues(sc: SetScenario, b: Build): Record<string, number> {
  const out: Record<string, number> = {}
  const base = sc.exact(b.counts, b.v)
  for (const [k, roll] of Object.entries(KQMS_SUB)) {
    const i = sc.keys.indexOf(k)
    if (i < 0) continue
    const v = b.v.slice()
    v[i] += roll
    out[k] = sc.exact(b.counts, v) / base - 1
  }
  return out
}
