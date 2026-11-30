/// <reference types="node" />
// gcsim configs for the constellation analysis of characters the KQM gcsim database has no team for (tools/cons-analysis/
// run_hand.py runs them at C0..C6): example teams and rotations of their KQM quick guides, gear from the guides (recs.ts),
// written by `GEN_CONSCFG=1 npx vitest run src/core/verify/consTeams.test.ts` into tools/cons-analysis/hand/<name>.txt
import { describe, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { gcsimConfig } from '../gcsim/config'
import { withRecGear } from '../recs'
import { getCharacter } from '../engine/registry'
import type { MemberInput, TeamCtx } from '../engine/types'

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../../tools/cons-analysis/hand')
const W: Record<string, string> = { sword: 'DullBlade', claymore: 'WasterGreatsword', polearm: 'BeginnersProtector', catalyst: 'ApprenticesNotes', bow: 'HuntersBow' }
const mem = (key: string, constellation = 0): MemberInput => withRecGear({ key, level: 90, constellation, talents: { auto: 9, skill: 9, burst: 9 }, weapon: { key: W[getCharacter(key).weaponType], level: 90, refinement: 1 }, artifacts: { sets: {}, sands: 'atk_', goblet: 'atk_', circlet: 'critRate_', liquid: { critRate_: 8, critDMG_: 8, atk_: 4 } } })
const ifQ = (n: string) => `if .${n}.burst.ready { ${n} burst; }`

// [name, members (key, constellation), one rotation; it repeats until the sim's 90 s]
const TEAMS: [string, [string, number][], string][] = [
  // KQM Zibai/Illuga: Illuga — Zibai — Columbina — C2 Xilonen (the best team without Linnea, whom gcsim lacks)
  ['zibai-illuga', [['Zibai', 0], ['Columbina', 0], ['Illuga', 0], ['Xilonen', 2]],
    `columbina skill; ${ifQ('columbina')}\nxilonen skill, attack:2;\n${ifQ('illuga')}\nilluga skill;\nzibai skill, attack:4, skill, attack:4, skill, attack:4, skill, attack:4, skill, attack;\n${ifQ('zibai')}`],
  // KQM Sandrone: Sandrone — Yae Miko — Odette — Escoffier; Yae 3[E] > Odette 2[E] (Q) > Escoffier (Q) E > Sandrone 3[C E] (Q)
  ['sandrone-yae', [['Sandrone', 0], ['YaeMiko', 0], ['Odette', 0], ['Escoffier', 0]],
    `yaemiko skill:3;\nodette skill:2;\n${ifQ('odette')}\n${ifQ('escoffier')}\nescoffier skill;\nif .sandrone.cons >= 1 { sandrone charge, skill, charge, skill; } else { sandrone charge, skill, charge, skill, charge, skill; }\n${ifQ('sandrone')}`],
  // KQM Alyosha: Sandrone — Odette — Yae Miko — Alyosha; Yae 3[E] > Odette 2[E] > Alyosha EQ > Sandrone combo
  ['alyosha-sandrone', [['Sandrone', 0], ['YaeMiko', 0], ['Odette', 0], ['Alyosha', 0]],
    `yaemiko skill:3;\nodette skill:2;\n${ifQ('odette')}\nalyosha skill;\n${ifQ('alyosha')}\nif .sandrone.cons >= 1 { sandrone charge, skill, charge, skill; } else { sandrone charge, skill, charge, skill, charge, skill; }\n${ifQ('sandrone')}`],
  // KQM Iansan: Iansan — Varesa — Furina — Xianyun; Furina ED Q > Iansan ECQ > Xianyun N1 EPQ > Varesa combo
  ['iansan-varesa', [['Varesa', 0], ['Iansan', 0], ['Furina', 0], ['Xianyun', 0]],
    `if .furina.skill.ready { furina skill; }
${ifQ('furina')}
iansan skill, attack;
${ifQ('iansan')}
xianyun skill, low_plunge;
${ifQ('xianyun')}
varesa_combo(6);`],
]

// Varesa's plunge combo, as the KQM database's Varesa sims write it
const FNS = `fn varesa_combo(amt) {
  for let j = 0; j < amt; j = j + 1 {
    if .varesa.skill.ready { varesa skill, attack, high_plunge[collision=1]; }
    else if .xianyun.status.xianyun-airborne-buff { varesa jump; if .airborne { varesa high_plunge[collision=1]; } }
    else { varesa charge, high_plunge[collision=1]; }
    if .varesa.energy >= 30 && .varesa.status.apex-drive { varesa burst; }
  }
}`

describe.skipIf(!(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.GEN_CONSCFG)('constellation analysis configs', () => {
  it('writes the configs', () => {
    fs.mkdirSync(DIR, { recursive: true })
    for (const [name, ms, rot] of TEAMS) {
      const team: TeamCtx = { members: ms.map(([k, c]) => mem(k, c)), active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
      const body = `${rot.includes('varesa_combo') ? FNS + '\n' : ''}for let i = 0; i < 20; i = i + 1 {\n${rot}\n}`
      const cfg = gcsimConfig(team, body, { duration: 90 }).replace(/^active \S+;/m, `active ${rot.match(/(\w+) (?:skill|attack|burst|charge)/)![1]};`)
      fs.writeFileSync(path.join(DIR, `${name}.txt`), cfg)
    }
  })
})
