// Prints a gcsim config for the Zibai team with Linnea replaced by an idle Noelle (gcsim has no Linnea yet).
import { it } from 'vitest'
import { artifactStatsOf } from '../engine/kqms'
import { zibaiLunarTeam } from './zibaiLunar'

const KEY: Record<string, string> = { hp: 'hp', hp_: 'hp%', atk: 'atk', atk_: 'atk%', def: 'def', def_: 'def%', eleMas: 'em', enerRech_: 'er', critRate_: 'cr', critDMG_: 'cd', geo_dmg_: 'geo%', hydro_dmg_: 'hydro%' }
const GC: Record<string, string> = { LightbearingMoonshard: 'lightbearingmoonshard', NocturnesCurtainCall: 'nocturnescurtaincall', DragonsBane: 'dragonsbane', NightOfTheSkysUnveiling: 'nightoftheskysunveiling', AubadeOfMorningstarAndMoon: 'aubadeofmorningstarandmoon', SilkenMoonsSerenade: 'silkenmoonsserenade' }

it('gcsim config', () => {
  const team = zibaiLunarTeam({ zibaiSig: true, linneaSig: true })
  const lines: string[] = []
  for (const m of team.members) {
    if (m.key === 'Linnea') {
      lines.push('noelle char lvl=90/90 cons=0 talent=1,1,1;', 'noelle add weapon="akuoumaru" refine=1 lvl=90/90;')
      continue
    }
    const k = m.key.toLowerCase()
    lines.push(`${k} char lvl=90/90 cons=${m.constellation} talent=${m.talents.auto},${m.talents.skill},${m.talents.burst};`)
    lines.push(`${k} add weapon="${GC[m.weapon.key]}" refine=${m.weapon.refinement} lvl=90/90;`)
    for (const [s, n] of Object.entries(m.artifacts.sets)) lines.push(`${k} add set="${GC[s]}" count=${n};`)
    const st = artifactStatsOf(m.artifacts)
    lines.push(`${k} add stats ${Object.entries(st).map(([a, v]) => `${KEY[a]}=${+v.toFixed(4)}`).join(' ')};`)
  }
  console.log('GCSIM\n' + lines.join('\n'))
})
