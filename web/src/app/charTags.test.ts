import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ARKHE, LORE, LUNAR, NIGHTSOUL, REVELATION, STELLAR, charLore, charTags } from './charTags'
import indexJson from '../data/characterIndex.json'
import metaJson from '../data/charMeta.json'

const META = metaJson as Record<string, { moonsign?: boolean }>

const DIR = join(__dirname, '../data/characters')
const KITS = join(__dirname, '../core/kits')
const PUBLIC = join(__dirname, '../../public/')
type Passive = { name: { en: string }; description: { en: string } }
const kits = Object.fromEntries(readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => {
  const d = JSON.parse(readFileSync(join(DIR, f), 'utf8')) as { key: string; passives?: Record<string, Passive> }
  return [d.key, Object.values(d.passives ?? {})]
}))
const withPassive = (name: string) => Object.keys(kits).filter((k) => kits[k].some((p) => p.name.en.startsWith(`${name}:`))).sort()

describe('character tags', () => {
  it('follow the passives in the game data', () => {
    expect([...STELLAR].sort()).toEqual(withPassive('Stellar Jubilee'))
    expect([...NIGHTSOUL].sort()).toEqual(withPassive("Night Realm's Gift"))
    expect(withPassive('Moonsign Benediction')).toEqual(Object.keys(META).filter((k) => META[k].moonsign).sort())
  })
  it('follow the kits that carry the Witch\'s Revelation toggle', () => {
    const withToggle = readdirSync(KITS).filter((f) => /^[A-Z].*\.ts$/.test(f) && /\bREVELATION_TOGGLE,/.test(readFileSync(join(KITS, f), 'utf8'))).map((f) => f.slice(0, -3)).sort()
    expect([...REVELATION].sort()).toEqual(withToggle)
  })
  it('give the lore objects only to the characters with the matching passive', () => {
    for (const k of LORE['moon-wheel'].keys) expect(META[k]?.moonsign, k).toBe(true)
    for (const k of LORE['stellar-linchpin'].keys) expect(STELLAR, k).toContain(k)
    expect(charLore('Columbina')).toEqual([])
    expect(charLore('TravelerCryo')).toEqual([])
    expect(charLore('Zibai').map((l) => l.gloss)).toEqual(['moon-wheel'])
  })
  it('know which Moonsign Benedictions turn a reaction Lunar', () => {
    const converts = withPassive('Moonsign Benediction').filter((k) => kits[k].some((p) => p.name.en.startsWith('Moonsign Benediction:') && /converted into/.test(p.description.en)))
    expect(Object.keys(LUNAR).sort()).toEqual(converts)
  })
  it('have an icon on disk for every character', () => {
    for (const c of indexJson as { key: string }[]) {
      for (const t of charTags(c.key)) expect(existsSync(join(PUBLIC, t.icon.slice(t.icon.indexOf('img/')))), `${c.key}: ${t.icon}`).toBe(true)
    }
    expect(charTags('Furina').map((t) => t.id)).toEqual(['pneuma', 'ousia'])
    expect(Object.keys(ARKHE).length).toBe(14)
  })
})
