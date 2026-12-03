// The Alchemy page's numbers (app/alchemy.ts): talent rows, reactions on the enemy's aura, lunar reactions with the
// allies the player added, and the modifiers' ghost holders.
import { describe, expect, it } from 'vitest'
import { alchemy, condRowsOf, decodeAlchemy, encodeAlchemy, partyOf, type AlchemyState } from './alchemy'
import { defaultMember } from './state'
import { computeTeamStats, tallyOf } from '../core/engine/aggregate'
import { combineRolled, enemyRes, lunarReactionPart, REACTION_LVL_MULT } from '../core/engine/damage'
import { resMult } from '../core/formulas'
import { getKit } from '../core/engine/registry'
import { NIGHTSOUL_ROWS } from './attackTags'
import { ENEMY_FORMS, formsMatching, looksOf } from './enemyForms'
import { galleryEnemy } from './enemyGallery'

const state = (key: string, patch: Partial<AlchemyState> = {}): AlchemyState => ({
  main: defaultMember(key), enemy: { level: 100, res: 0.1, aura: 'none' }, conds: {}, mods: [], counts: { moonsign: 0, hexerei: 0 }, ...patch,
})

describe('alchemy', () => {
  it('rows of every talent; a Pyro hit on Hydro is Vaporized; Overloaded once per tab on Electro', () => {
    const plain = alchemy(state('HuTao'), 'en')
    expect(plain.tabs.auto.length).toBeGreaterThan(3)
    const vape = alchemy(state('HuTao', { enemy: { level: 100, res: 0.1, aura: 'hydro' } }), 'en')
    const skill = vape.tabs.skill.find((r) => r.kind === 'hit' && r.element === 'pyro')!
    expect(skill.kind === 'hit' && skill.amp).toBe('vaporize')
    const before = plain.tabs.skill.find((r) => r.id === skill.id)!
    expect(skill.kind === 'hit' && before.kind === 'hit' && skill.plain / before.plain).toBeGreaterThan(1.5)
    const ol = alchemy(state('HuTao', { enemy: { level: 100, res: 0.1, aura: 'electro' } }), 'en')
    expect(ol.tabs.burst.filter((r) => r.id === 'overloaded')).toHaveLength(1)
    // the Normal Attack tab has Pyro charged attacks under her Skill's infusion only: no row without Pyro hits there
    for (const t of ['auto', 'skill', 'burst'] as const) expect(ol.tabs[t].filter((r) => r.id === 'overloaded').length).toBeLessThanOrEqual(1)
  })

  it('crit: crit = non-crit × (1 + CRIT DMG), average between', () => {
    const r = alchemy(state('Furina'), 'en').tabs.skill.find((x) => x.kind === 'hit')!
    if (r.kind !== 'hit') throw new Error()
    expect(r.crit).toBeGreaterThan(r.plain)
    expect(r.avg).toBeGreaterThan(r.plain)
    expect(r.avg).toBeLessThan(r.crit)
  })

  it('shields and heals sit in their talent: Zhongli shield, Bennett heal', () => {
    expect(alchemy(state('Zhongli'), 'en').tabs.skill.some((r) => r.kind === 'shield')).toBe(true)
    expect(alchemy(state('Bennett'), 'en').tabs.burst.some((r) => r.kind === 'heal')).toBe(true)
  })

  it('Lunar-Crystallize on a Hydro aura: every Hydro or Geo member contributes with its own stats', () => {
    const alone = alchemy(state('Zibai', { enemy: { level: 100, res: 0.1, aura: 'hydro' } }), 'en')
    const row = Object.values(alone.tabs).flat().find((r) => r.id === 'lunarcrystallize')
    expect(row).toBeTruthy()
    const withAlly = state('Zibai', { enemy: { level: 100, res: 0.1, aura: 'hydro' }, mods: [{ id: 'a', on: true, kind: 'char', member: defaultMember('Columbina') }] })
    const r2 = Object.values(alchemy(withAlly, 'en').tabs).flat().find((r) => r.id === 'lunarcrystallize')!
    if (r2.kind !== 'reaction') throw new Error()
    expect(r2.contributions!.map((c) => c.key).sort()).toEqual(['Columbina', 'Zibai'])
    const { ctx } = partyOf(withAlly)
    const ts = computeTeamStats(ctx)
    expect(r2.avg).toBeCloseTo(combineRolled(ctx.members.map((m, i) => lunarReactionPart(ts.total[i], 'lunarcrystallize', m.level, ctx.enemy))), 6)
  })

  it('Stellar Swirl replaces Cryo Swirl with an enabler in the party: 0.75 Anemo hit, Detonation ×2 / ×3 in Cryo, Cryo members contribute', () => {
    const cryo = { level: 100, res: 0.1, aura: 'cryo' as const }
    const plain = Object.values(alchemy(state('Sucrose', { enemy: cryo }), 'en').tabs).flat()
    expect(plain.some((r) => r.id === 'swirlcryo')).toBe(true)
    expect(plain.some((r) => r.id.startsWith('stellar'))).toBe(false)
    // Vesna's own passive enables it (game text): she is the only contributor, 0.6 of her hit (gcsim sswContributorMult)
    const st = state('Vesna', { enemy: cryo })
    const rows = Object.values(alchemy(st, 'en').tabs).flat()
    expect(rows.some((r) => r.id === 'swirlcryo')).toBe(false)
    const hit = rows.find((r) => r.id === 'stellarswirl')!
    if (hit.kind !== 'reaction') throw new Error()
    const { ctx } = partyOf(st)
    const s = computeTeamStats(ctx).total[0]
    const g = (k: string) => (s as Record<string, number>)[k] ?? 0
    const em = g('eleMas')
    const by = (mult: number, ele: 'anemo' | 'cryo') => 0.6 * (mult * REACTION_LVL_MULT[90] * (1 + 6 * em / (em + 2000) + g('stellarswirl_dmg_')) * (1 + g('stellarswirl_baseDmg_')) + g('stellarswirl_dmgInc'))
      * resMult(enemyRes(s, ctx.enemy, ele))
    expect(hit.plain).toBeCloseTo(by(0.75, 'anemo'), 4)
    const d1 = rows.find((r) => r.id === 'stellardetonation1')!, d2 = rows.find((r) => r.id === 'stellardetonation2')!
    if (d1.kind !== 'reaction' || d2.kind !== 'reaction') throw new Error()
    expect(d1.plain).toBeCloseTo(by(2, 'cryo'), 4)
    expect(d2.plain).toBeCloseTo(by(3, 'cryo'), 4)
    // a Cryo enabler as an ally: Sucrose's Swirl turns Stellar and the ally contributes; on Frozen too
    const withOdette = state('Sucrose', { enemy: { ...cryo, aura: 'frozen' }, mods: [{ id: 'a', on: true, kind: 'char', member: defaultMember('Odette') }] })
    const r2 = Object.values(alchemy(withOdette, 'en').tabs).flat().find((r) => r.id === 'stellarswirl')!
    if (r2.kind !== 'reaction') throw new Error()
    expect(r2.contributions!.map((c) => c.key).sort()).toEqual(['Odette', 'Sucrose'])
  })

  it('Stellar-Conduct replaces Superconduct and deals no damage of its own', () => {
    const ec = { level: 100, res: 0.1, aura: 'cryo' as const }
    const alone = Object.values(alchemy(state('Fischl', { enemy: ec }), 'en').tabs).flat()
    expect(alone.some((r) => r.id === 'superconduct')).toBe(true)
    const rows = Object.values(alchemy(state('Mitya', { enemy: ec }), 'en').tabs).flat()
    expect(rows.some((r) => r.id === 'superconduct')).toBe(false)
    expect(rows.find((r) => r.id === 'stellarconduct')?.kind).toBe('note')
  })

  it('a weapon or set modifier is held by a ghost: its effects count, its element and kit do not', () => {
    const base = state('Bennett')
    const st = { ...base, mods: [{ id: 'w', on: true, kind: 'weapon' as const, weapon: { key: 'ThrillingTalesOfDragonSlayers', level: 90, refinement: 5 } }] }
    const { ctx } = partyOf(st)
    expect(ctx.members).toHaveLength(2)
    expect(tallyOf(ctx).element).toEqual({ pyro: 1 })
    const atk0 = alchemy(base, 'en').stats[0].atk!, atk1 = alchemy(st, 'en').stats[0].atk!
    expect(atk1).toBeGreaterThan(atk0)
    // Bennett's own Burst ATK bonus is not doubled by the ghost (its kit's buffs do not count)
    const off = { ...st, conds: { 'Kaeya.ThrillingTalesOfDragonSlayers.Heritage': false } }
    expect(alchemy(off, 'en').stats[0].atk!).toBeCloseTo(atk0, 6)
  })

  it('hand-set counts: Hexerei and Moonsign reach the tally without allies', () => {
    const { ctx } = partyOf(state('Fischl', { counts: { moonsign: 2, hexerei: 2 } }))
    expect(tallyOf(ctx)).toMatchObject({ moonsign: 2, hexerei: 2 })
  })

  it('every Nightsoul row named in attackTags.ts is a row of that kit', () => {
    for (const [k, ids] of Object.entries(NIGHTSOUL_ROWS)) {
      const have = new Set(getKit(k)!.hits.map((h) => h.id))
      for (const id of ids) expect(have.has(id), `${k}.${id}`).toBe(true)
    }
    const mav = alchemy(state('Mavuika'), 'en').tabs.skill
    expect(mav.find((r) => r.id === 'ring' && r.kind === 'hit' && r.nightsoul)).toBeTruthy()
  })

  it('enemy forms: the Narwhal Dark Shadow is its third variant with 70% Electro RES, found by name', () => {
    for (const f of ENEMY_FORMS) {
      const e = galleryEnemy(f.key)!
      expect(e.variants[f.variant], f.id).toBeTruthy()
      if (f.state !== undefined) expect(e.states![f.state].res, f.id).toEqual(e.variants[f.variant].res)
    }
    const narwhal = galleryEnemy('alldevouringnarwhal')!
    expect(narwhal.variants[2].res.electro).toBe(0.7)
    expect(looksOf(narwhal, 2).name.ru).toBe('Тёмная тень')
    expect(looksOf(narwhal, 0).name.ru).toBe('Всепожирающий нарвал')
    expect(formsMatching('тень').map((f) => f.id)).toEqual(['shadow'])
  })

  it('Nefer: Veils of Falsehood stop at 3, at 5 from C2; every Phantasm Performance hit takes +8% per Veil', () => {
    const nefer = (cons: number, veils: number) => {
      const st = state('Nefer', { counts: { moonsign: 2, hexerei: 0 }, conds: { 'Nefer.a1VeilStacks': veils } })
      st.main = { ...st.main, constellation: cons }
      const res = alchemy(st, 'en')
      const avg = (id: string) => { const r = res.tabs.skill.find((x) => x.id === id)!; if (r.kind !== 'hit') throw new Error(id); return r.avg }
      return { avg, max: condRowsOf(res.ctx, 'en').find((r) => r.key === 'Nefer.a1VeilStacks')!.def.max }
    }
    const [c0v0, c0v2, c0v3, c0v5, c2v3, c2v4] = [nefer(0, 0), nefer(0, 2), nefer(0, 3), nefer(0, 5), nefer(2, 3), nefer(2, 4)]
    expect(c0v3.max).toBe(3)
    expect(c2v3.max).toBe(5)
    for (const id of ['phantasm1', 'phantasm2', 'shade1', 'shade2', 'shade3']) {
      expect(c0v2.avg(id) / c0v0.avg(id)).toBeCloseTo(1.16, 6) // below 3 Veils no EM is gained: the multiplier alone
      expect(c0v5.avg(id)).toBe(c0v3.avg(id))
      expect(c2v4.avg(id)).toBeGreaterThan(c2v3.avg(id))
    }
    expect(c0v2.avg('skill')).toBe(c0v0.avg('skill'))
  })

  it('a shared link holds the whole state, without library build ids; a broken payload is not a state', () => {
    const st = state('Zibai', { enemy: { level: 95, res: 0.1, aura: 'hydro', kind: 'alldevouringnarwhal', variant: 2, state: 1 }, mods: [{ id: 'a', on: true, kind: 'char', member: { ...defaultMember('Columbina'), buildId: 'x', buildRev: 3 } }] })
    st.main = { ...st.main, buildId: 'y' }
    const back = decodeAlchemy(encodeAlchemy(st))!
    expect(back.enemy).toEqual(st.enemy)
    expect(back.main.buildId).toBeUndefined()
    expect(back.mods[0].kind === 'char' && back.mods[0].member.buildId).toBeUndefined()
    expect(alchemy(back, 'en').tabs.skill.map((r) => r.id)).toEqual(alchemy(st, 'en').tabs.skill.map((r) => r.id))
    expect(decodeAlchemy('not-a-payload')).toBeNull()
  })

  it('absorption: with no Pyro/Hydro/Electro/Cryo teammate the rows one would change are marked, the ones it adds counted', () => {
    const varka = alchemy(state('Varka'), 'en')
    const marked = varka.tabs.skill.filter((r) => r.kind === 'hit' && r.absorb).map((r) => r.id)
    expect(marked.length).toBeGreaterThan(0)
    expect(marked.every((id) => id.endsWith('_physical'))).toBe(true)
    const withPyro = alchemy(state('Varka', { mods: [{ id: 'x', on: true, kind: 'char', member: defaultMember('Bennett') }] }), 'en')
    expect(withPyro.tabs.skill.some((r) => r.kind === 'hit' && r.absorb)).toBe(false)
    expect(alchemy(state('KaedeharaKazuha'), 'en').absorbHidden.burst).toBeGreaterThan(0)
  })
})
