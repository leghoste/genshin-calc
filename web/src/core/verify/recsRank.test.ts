// KQM's weapon order against this engine's, in the presets' teams (a report, not a check: a guide weighs things a
// single rotation does not, such as other teams, refinements and cost).
import { it } from 'vitest'
import { PRESETS } from '../presets'
import { recFor } from '../recs'
import { rankWeapons } from '../../app/calc'
import { getWeapon } from '../engine/registry'

it.skipIf(!process.env.RECS_REPORT)('KQM weapon order vs this engine, preset teams', () => {
  const lines: string[] = []
  for (const p of PRESETS) {
    const team = p.team()
    const t = { name: '', members: team.members, conds: {}, enemy: team.enemy }
    team.members.forEach((m, i) => {
      const ws = recFor(m.key).weapons.filter((k) => { try { return !!getWeapon(k) } catch { return false } })
      if (ws.length < 2) return
      const r = rankWeapons(t, i, ws, 'en')
      const best = Math.max(...r.rows.map((x) => x.v))
      const top = r.rows.reduce((a, b) => (b.v > a.v ? b : a))
      lines.push(`${p.id} ${m.key}: KQM#1 ${ws[0]} ${((r.rows[0].v / best) * 100).toFixed(1)}%` + (top.key !== ws[0] ? `, best here ${top.key} (KQM #${ws.indexOf(top.key) + 1})` : ''))
    })
  }
  console.log(lines.join('\n'))
}, 600000)
