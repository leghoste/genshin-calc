import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import { simulate } from './rotation'
import { fitScreen, screenOf, shownStats, withScreen } from './screen'
import { defaultMember } from '../../app/state'
import type { MemberInput } from './types'

// The Stats mode: a KQM slot's own character screen typed in as numbers gives the same team damage (spec §5: within
// 0.1%), and the fit holds for passives that turn one stat into another.
describe('Stats mode (character screen)', () => {
  it('every preset: the KQM screen typed in as numbers gives the same damage', () => {
    for (const p of PRESETS) {
      const team = p.team(), rot = p.rotation()
      const kqm = simulate(team, rot).total
      const members = team.members.map((m) => withScreen(m, screenOf(m)).m)
      const typed = simulate({ ...team, members }, rot).total
      expect(Math.abs(typed / kqm - 1), p.id).toBeLessThan(0.001)
    }
  }, 120_000)

  const fitsBack = (m: MemberInput, change: Record<string, number>) => {
    const screen = { ...screenOf(m), ...change }
    const f = fitScreen(m, screen)
    expect(f.miss).toEqual({})
    const s = shownStats({ ...m, artifacts: { ...m.artifacts, real: f.real } })
    for (const [k, v] of Object.entries(screen)) expect(s[k] ?? 0, k).toBeCloseTo(v as number, 2)
  }
  it('converters are solved, not doubled: Engulfing Lightning (ATK from ER), Raiden A4', () => {
    const m = { ...defaultMember('RaidenShogun'), weapon: { key: 'EngulfingLightning', level: 90, refinement: 1 } }
    fitsBack(m, { enerRech_: 2.6, atk: 2100 })
  })
  it('Staff of Homa (ATK from HP) on Hu Tao', () => {
    fitsBack({ ...defaultMember('HuTao'), weapon: { key: 'StaffOfHoma', level: 90, refinement: 1 } }, { hp: 36000, atk: 1500, critDMG_: 2.2 })
  })
  it('Kokomi (CRIT Rate -100%, Healing Bonus +25%)', () => {
    fitsBack(defaultMember('SangonomiyaKokomi'), { hp: 45000, heal_: 0.5 })
  })
  it('a weapon swap keeps the artifacts: the screen follows the new weapon', () => {
    const hutao = { ...defaultMember('HuTao'), weapon: { key: 'StaffOfHoma', level: 90, refinement: 1 } }
    const m = withScreen(hutao, { ...screenOf(hutao), critRate_: 0.7 }).m
    const swapped = { ...m, weapon: { key: 'DragonsBane', level: 90, refinement: 5 } }
    expect(screenOf(swapped).critDMG_).toBeLessThan(screenOf(m).critDMG_!)
    expect(screenOf(swapped).critRate_).toBeCloseTo(0.7, 4)
  })
  it('numbers read in the team count the elemental resonance (Pyro: ATK +25%)', () => {
    const hutao = defaultMember('HuTao'), party = [hutao, defaultMember('Bennett'), defaultMember('Xingqiu'), defaultMember('Zhongli')]
    const solo = shownStats(hutao, party), inTeam = shownStats({ ...hutao, screenInTeam: true }, party)
    expect(inTeam.atk! / solo.atk!).toBeGreaterThan(1.05)
    // typed in the team: the fit leaves the resonance to the engine
    const m = withScreen({ ...hutao, screenInTeam: true }, screenOf({ ...hutao, screenInTeam: true }, party), party).m
    expect(shownStats(m, party).atk).toBeCloseTo(inTeam.atk!, 1)
  })
  it('a buff marked off the screen is left out of it', async () => {
    const { teamBuffs } = await import('./aggregate')
    const m = defaultMember('HuTao')
    const team = { members: [m], active: 0, conds: {}, enemy: { level: 100, res: 0.1 } }
    const always = teamBuffs(team).filter((o) => !o.buff.cond)
    expect(teamBuffs(team, { only: (b) => b.screen ?? !b.cond }).length).toBe(always.length)
    expect(teamBuffs(team, { only: () => false }).length).toBe(0)
  })
})
