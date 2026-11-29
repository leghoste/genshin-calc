// A gcsim run in the presets' fixture format (core/presets/gcsim.ts), so this engine can match its hits to the kits and
// compute them itself: hits from gcsim's calc entries, reactions from damage entries, actions and status timers.
import type { Fixture } from '../presets/gcsim'
import type { GcsimSample } from './runner'

const TRANS: Record<string, string> = { overload: 'overload', electrocharged: 'electrocharged', superconduct: 'superconduct', shatter: 'shatter', bloom: 'bloom', burgeon: 'burgeon', hyperbloom: 'hyperbloom', burning: 'burning' }
const transOf = (abil: string): { r: string; ele: string } | undefined => {
  const a = abil.toLowerCase()
  if (a.includes('(self damage)')) return undefined
  const sw = a.match(/^swirl-(\w+)/)
  if (sw) return { r: 'swirl', ele: sw[1] }
  const k = Object.keys(TRANS).find((t) => a === t || a.startsWith(t + ' ') || a === t + 'ed')
  return k ? { r: TRANS[k], ele: '' } : undefined
}

export function fixtureFromLogs(s: GcsimSample, note = 'gcsim run in the browser'): Fixture {
  const logs = s.logs
  const names = (s as unknown as { character_details?: { name: string }[] }).character_details?.map((c) => c.name) ?? []
  const init = (s as unknown as { initial_character?: string }).initial_character
  const swaps: { f: number; to: number }[] = []
  for (const e of logs) if (e.event === 'action' && /^swapping /.test(e.msg)) { const to = names.indexOf(e.msg.split(' to ')[1]); if (to >= 0) swaps.push({ f: e.frame, to }) }
  const activeAt = (f: number) => { let a = init ? Math.max(0, names.indexOf(init)) : 0; for (const w of swaps) if (w.f <= f) a = w.to; return a }

  // rejected pre-damage modifiers and the amp/catalyze of each damage event, by frame|char|ability
  const dmgInfo = new Map<string, { off: string[]; amp: string }>()
  for (const e of logs) if (e.event === 'damage') {
    const L = e.logs as Record<string, unknown>
    const off: string[] = []
    const pre = L.pre_damage_mods
    if (Array.isArray(pre)) for (let i = 0; i < pre.length; i += 2) if (String(pre[i + 1]).includes('not met')) off.push(String(pre[i]))
    dmgInfo.set(`${e.frame}|${e.char_index}|${L.abil}`, { off, amp: String(L.amp || L.cata || '') })
  }
  const hits: Fixture['hits'] = []
  const trans: Fixture['trans'] = []
  for (const e of logs) {
    const L = e.logs as Record<string, number | string | boolean>
    const abil = String(L.abil)
    if (e.event === 'calc') {
      if (transOf(abil) || e.char_index < 0) continue
      const info = dmgInfo.get(`${e.frame}|${e.char_index}|${abil}`)
      const hp = (L.base_hp as number) * (1 + (L.hp_per as number)) + (L.flat_hp as number)
      const avg = (L.avg_crit_dmg_react as number) || (L.avg_crit_dmg as number)
      const h: Fixture['hits'][number] = { f: e.frame, c: e.char_index, a: activeAt(e.frame), e: L.ele as number, mv: L.talent as number, avg, amp: info?.amp ?? '', abil }
      if (L.flat_dmg) { h.fl = L.flat_dmg as number; h.hp = hp }
      if (info?.off.length) h.off = info.off
      hits.push(h)
    } else if (e.event === 'damage' && e.char_index >= 0) {
      const t = transOf(abil)
      if (t && (L.damage as number) > 0) trans.push({ f: e.frame, c: e.char_index, a: activeAt(e.frame), r: t.r, ele: t.ele || String(L.ele), avg: L.damage as number })
    }
  }
  const actions = logs.filter((e) => e.event === 'action' && /^executed /.test(e.msg)).map((e) => ({ f: e.frame, c: e.char_index, a: String((e.logs as { action?: string }).action ?? '') }))
  const status: Fixture['status'] = []
  for (const e of logs) if (e.event === 'status' && /added|extended|refreshed/.test(e.msg)) {
    const L = e.logs as { key?: string; expiry?: number }
    if (L.key) status.push({ f: e.frame, c: e.char_index, k: L.key, x: L.expiry ?? -1 })
  }
  return { note, hits, trans, actions, status, counters: [] }
}
