import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ARKHE, LUNAR, NIGHTSOUL, STELLAR, charTags } from './charTags'
import indexJson from '../data/characterIndex.json'
import metaJson from '../data/charMeta.json'

const META = metaJson as Record<string, { moonsign?: boolean }>

const DIR = join(__dirname, '../data/characters')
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
