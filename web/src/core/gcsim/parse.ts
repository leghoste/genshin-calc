// A gcsim run as this site's rotation views: every damage event with gcsim's expected (crit-averaged) damage, the
// modifiers active on it, and gcsim's status timers as buff windows. The damage here is gcsim's own.
import type { Rotation, RotationEvent, RotationResult } from '../engine/rotation'
import type { GcsimSample } from './runner'

const SKIP = new Set(['abil', 'amp', 'attack-tag', 'cata', 'crit', 'damage', 'ele', 'source_frame', 'target', 'pre_damage_mods', 'resist_mods'])

export interface GcsimRun {
  rotation: Rotation
  sim: RotationResult
  /** status windows (seconds) per "gcsim:<key>" */
  windows: Record<string, { a: number; b: number }[]>
  /** executed actions: frame, member, action */
  actions: { f: number; c: number; a: string }[]
  /** last frame counted (a second after the last action) */
  endFrame: number
}

export function parseRun(s: GcsimSample, members: number, duration: number): GcsimRun {
  const logs = s.logs
  // expected damage of each hit: gcsim's calc event for it (average over crit), else the damage itself (reactions)
  const calc = new Map<string, number>()
  // transformative reactions are logged with their damage (no crit); their calc entries and party self-damage are skipped
  const TRANS = /^(overload|electrocharged|superconduct|swirl|shatter|bloom|burgeon|hyperbloom|burning)/
  for (const e of logs) if (e.event === 'calc' && !TRANS.test(String((e.logs as Record<string, unknown>).abil))) {
    const L = e.logs as Record<string, number | string>
    const avg = (L.avg_crit_dmg_react as number) || (L.avg_crit_dmg as number)
    calc.set(`${e.frame}|${e.char_index}|${L.abil}`, avg)
  }
  // on-field character over time
  let active = 0
  const swaps: { f: number; to: number }[] = []
  const names = (s as unknown as { character_details?: { name: string }[] }).character_details?.map((c) => c.name) ?? []
  for (const e of logs) if (e.event === 'action' && /^swapping /.test(e.msg)) {
    const to = names.indexOf(e.msg.split(' to ')[1])
    if (to >= 0) swaps.push({ f: e.frame, to })
  }
  const activeAt = (f: number) => { let a = (s as unknown as { initial_character?: string }).initial_character ? Math.max(0, names.indexOf((s as unknown as { initial_character: string }).initial_character)) : 0; for (const w of swaps) if (w.f <= f) a = w.to; return a }
  active = activeAt(0)

  // one pass of the script ends a second after its last action: damage later than that (lingering DoTs, summons) would
  // belong to the next pass of a looping rotation, so it is left out, as the presets' gcsim samples did
  const lastAction = Math.max(0, ...logs.filter((e) => e.event === 'action' && /^executed /.test(e.msg)).map((e) => e.frame))
  const endFrame = lastAction ? lastAction + 60 : duration * 60
  const events: RotationEvent[] = []
  const results: RotationResult['events'] = []
  const byMember = new Array(members).fill(0)
  for (const e of logs) {
    if (e.event !== 'damage' || e.char_index < 0 || e.frame > endFrame) continue
    const L = e.logs
    const abil = String(L.abil)
    if (abil.includes('(self damage)')) continue
    const avg = calc.get(`${e.frame}|${e.char_index}|${abil}`) ?? (L.damage as number)
    if (!avg) continue
    const conds: Record<string, boolean> = {}
    const mods = (arr: unknown) => { if (Array.isArray(arr)) for (let i = 0; i < arr.length; i += 2) if (typeof arr[i] === 'string' && !String(arr[i + 1]).includes('not met')) conds[`gcsim:${arr[i]}`] = true }
    for (const [k, v] of Object.entries(L)) if (!SKIP.has(k) && Array.isArray(v) && !v.some((x) => String(x).includes('not met'))) conds[`gcsim:${k}`] = true
    mods(L.pre_damage_mods); mods(L.resist_mods)
    const t = e.frame / 60
    events.push({ t, member: e.char_index, hit: `gcsim:${abil}`, conds, active: activeAt(e.frame) })
    results.push({ t, member: e.char_index, id: abil, label: abil, dmg: avg, base: 0 })
    byMember[e.char_index] += avg
  }
  // status timers (added / extended), merged per key
  const raw = new Map<string, { a: number; b: number }[]>()
  for (const e of logs) if (e.event === 'status' && /added|extended|refreshed/.test(e.msg)) {
    const L = e.logs as { key?: string; expiry?: number }
    if (!L.key) continue
    const b = L.expiry === undefined || L.expiry < 0 ? duration * 60 : L.expiry
    const list = raw.get(L.key) ?? []
    list.push({ a: e.frame / 60, b: b / 60 })
    raw.set(L.key, list)
  }
  const windows: GcsimRun['windows'] = {}
  for (const [k, ws] of raw) {
    const m: { a: number; b: number }[] = []
    for (const w of ws.sort((p, q) => p.a - q.a)) { const last = m.at(-1); if (last && w.a <= last.b) last.b = Math.max(last.b, w.b); else m.push({ ...w }) }
    windows[`gcsim:${k}`] = m
  }
  const actions = logs.filter((e) => e.event === 'action' && /^executed /.test(e.msg)).map((e) => ({ f: e.frame, c: e.char_index, a: String((e.logs as { action?: string }).action ?? e.msg.slice(9)) }))
  const total = byMember.reduce((a, b) => a + b, 0)
  const end = Math.max(1, endFrame / 60, ...results.map((r) => r.t))
  return {
    rotation: { duration: Math.ceil(end), rotations: 1, active, events },
    sim: { total, dps: total / end, events: results, byMember },
    windows,
    actions,
    endFrame,
  }
}
