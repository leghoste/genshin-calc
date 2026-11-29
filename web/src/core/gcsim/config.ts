// A team as a gcsim config (gcsim runs in the browser for custom rotations): characters, weapons, sets and the
// artifact stats this site computes (KQMS standard), plus the action script.
import framesData from '../../data/frames.json'
import { artifactStatsOf } from '../engine/kqms'
import type { MemberInput, TeamCtx } from '../engine/types'
import { getWeapon } from '../engine/registry'

const FRAMES = (framesData as unknown as { chars: Record<string, { gcsim: string; approximate?: unknown }> }).chars

/** gcsim's key for a character, or undefined when gcsim has no implementation (frames.json marks those approximate) */
export function gcsimChar(key: string): string | undefined {
  const f = FRAMES[key]
  return f && !f.approximate ? f.gcsim : undefined
}
/** gcsim keys of weapons and sets are GO's in lower case. Checked one by one against gcsim b107b5d: these it lacks
 * (the weapon is then replaced by the 1-star one of its type and the set left out; the page says so) */
export const GCSIM_LACKS = new Set(['HymnOfTheMaelstrom', 'StarsealedEdict', 'TinyMiracle', 'Adventurer', 'LuckyDog', 'TravelingDoctor',
  'PrayersForIllumination', 'PrayersForDestiny', 'PrayersForWisdom', 'PrayersToSpringtime'])
const STAND_IN: Record<string, string> = { catalyst: 'apprenticesnotes', sword: 'dullblade', claymore: 'wastergreatsword', polearm: 'beginnersprotector', bow: 'huntersbow' }
export const gcsimWeapon = (key: string) => (GCSIM_LACKS.has(key) ? STAND_IN[getWeapon(key).weaponType] : key.toLowerCase())
export const gcsimSet = (key: string) => (GCSIM_LACKS.has(key) ? undefined : key.toLowerCase())

const STAT: Record<string, string> = {
  hp: 'hp', hp_: 'hp%', atk: 'atk', atk_: 'atk%', def: 'def', def_: 'def%', eleMas: 'em', enerRech_: 'er', critRate_: 'cr', critDMG_: 'cd', heal_: 'heal',
  pyro_dmg_: 'pyro%', hydro_dmg_: 'hydro%', electro_dmg_: 'electro%', cryo_dmg_: 'cryo%', anemo_dmg_: 'anemo%', geo_dmg_: 'geo%', dendro_dmg_: 'dendro%', physical_dmg_: 'phys%',
}

function memberLines(m: MemberInput): string[] {
  const k = gcsimChar(m.key)!
  const lines = [
    `${k} char lvl=${m.level}/90 cons=${m.constellation} talent=${m.talents.auto},${m.talents.skill},${m.talents.burst};`,
    `${k} add weapon="${gcsimWeapon(m.weapon.key)}" refine=${m.weapon.refinement} lvl=${m.weapon.level}/90;`,
  ]
  for (const [s, n] of Object.entries(m.artifacts.sets)) if (n >= 2 && gcsimSet(s)) lines.push(`${k} add set="${gcsimSet(s)}" count=${n};`)
  const st = artifactStatsOf(m.artifacts)
  lines.push(`${k} add stats ${Object.entries(st).filter(([a, v]) => STAT[a] && v).map(([a, v]) => `${STAT[a]}=${+(+v).toFixed(4)}`).join(' ')};`)
  return lines
}

/** members gcsim cannot run (no implementation): the rotation falls back to frame-data stitching for them */
export const unsupported = (team: TeamCtx) => team.members.filter((m) => !gcsimChar(m.key)).map((m) => m.key)

/** A default script: supports' Skill and Burst, then the first member's Skill, Burst and three Normal combos. */
export function defaultScript(team: TeamCtx): string {
  const names = team.members.map((m) => gcsimChar(m.key) ?? m.key.toLowerCase())
  const lines = names.slice(1).map((n) => `${n} skill, burst;`)
  lines.push(`${names[0]} skill, burst, attack:3, attack:3, attack:3;`)
  return lines.join('\n')
}

export function gcsimConfig(team: TeamCtx, script: string, opts: { duration?: number; enemyLevel?: number; res?: number } = {}): string {
  const first = script.trim().split(/\s+/)[0]
  return [
    `options iteration=1 duration=${opts.duration ?? 30} swap_delay=12;`,
    `target lvl=${opts.enemyLevel ?? team.enemy.level} resist=${opts.res ?? team.enemy.res};`,
    'energy every interval=480,720 amount=1;',
    ...team.members.flatMap(memberLines),
    `active ${first};`,
    script.trim(),
  ].join('\n')
}

/** The presets' shorthand ("attack:3 x3", "(attack, charge) x6") written out as gcsim script, one character per line. */
export function expandScript(short: string): string {
  return short.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
    const sp = p.indexOf(' ')
    const items: string[] = []
    let depth = 0, cur = ''
    for (const ch of p.slice(sp + 1)) {
      if (ch === '(') depth++
      if (ch === ')') depth--
      if (ch === ',' && !depth) { items.push(cur.trim()); cur = '' } else cur += ch
    }
    if (cur.trim()) items.push(cur.trim())
    const out: string[] = []
    for (const it of items) {
      const m = it.match(/^(.*?)\s+x(\d+)$/)
      const body = m ? m[1] : it
      const acts = body.startsWith('(') ? body.slice(1, -1).split(',').map((s) => s.trim()) : [body]
      for (let i = 0; i < (m ? +m[2] : 1); i++) out.push(...acts)
    }
    return `${p.slice(0, sp)} ${out.join(', ')};`
  }).join('\n')
}

export interface GcsimAction { member: number; a: string }

/** Actions as a gcsim script: consecutive actions of one character on one line. */
export function actionsToScript(acts: GcsimAction[], team: TeamCtx): string {
  const lines: string[] = []
  let cur: GcsimAction[] = []
  const flush = () => { if (cur.length) lines.push(`${gcsimChar(team.members[cur[0].member].key) ?? team.members[cur[0].member].key.toLowerCase()} ${cur.map((x) => x.a).join(', ')};`); cur = [] }
  for (const x of acts) { if (cur.length && cur[0].member !== x.member) flush(); cur.push(x) }
  flush()
  return lines.join('\n')
}

/** The default actions: supports' Skill and Burst, then the first member's Skill, Burst and three Normal combos. */
export function defaultActions(team: TeamCtx): GcsimAction[] {
  const out: GcsimAction[] = []
  team.members.forEach((_, i) => { if (i) out.push({ member: i, a: 'skill' }, { member: i, a: 'burst' }) })
  out.push({ member: 0, a: 'skill' }, { member: 0, a: 'burst' }, { member: 0, a: 'attack:3' }, { member: 0, a: 'attack:3' }, { member: 0, a: 'attack:3' })
  return out
}
