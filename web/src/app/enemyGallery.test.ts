import { describe, expect, it } from 'vitest'
import { GALLERY, galleryEnemy, statsAt, asTarget, loadEnemyText } from './enemyGallery'
import { ENEMIES, openWorldHp } from './enemies'

describe('enemy gallery data', () => {
  it('has every archive enemy, unique keys, a portrait each', () => {
    expect(GALLERY.length).toBe(358)
    expect(new Set(GALLERY.map((e) => e.key)).size).toBe(GALLERY.length)
    for (const e of GALLERY) expect(e.img).toBe(`e/${e.key}.webp`)
  })
  it('keeps the picker keys and its numbers', () => {
    for (const p of ENEMIES) {
      const g = galleryEnemy(p.gcsim)!
      expect(g, p.gcsim).toBeTruthy()
      const v = g.variants[g.primary]
      expect(v.res).toEqual(p.res)
      expect(statsAt(v, 90).hp).toBeCloseTo(openWorldHp(p, 90), 3)
    }
  })
  it('levels HP, ATK and DEF on the game curves', () => {
    const v = galleryEnemy('dendroslime')!.variants[0]
    const s = statsAt(v, 1)
    expect(s.hp).toBeCloseTo(10.8672 * 5.367859, 2)
    expect(s.def).toBeCloseTo(505, 6)
    expect(statsAt(v, 100).def).toBeCloseTo(1000, 6)
  })
  it('carries what the game data cannot: immunities and RES by state', () => {
    expect(galleryEnemy('dendroslime')!.immune).toEqual(['dendro'])
    expect(galleryEnemy('lupusboreasdominatorofwolves')!.immune).toEqual(['anemo', 'cryo'])
    const vine = galleryEnemy('pyroregisvine')!
    expect(vine.states![0].res.pyro).toBe(1.7)
    expect(vine.states!.find((s) => s.data)!.state.en).toBe('Stunned')
  })
  it('turns a variant into the calculator target', () => {
    const t = asTarget({ level: 100, res: 0.1 }, galleryEnemy('alldevouringnarwhal')!)
    expect(t.res).toBe(0.1)
    expect(t.resBy).toEqual({ hydro: 0.7 })
    expect(t.kind).toBe('alldevouringnarwhal')
  })
  it('loads the text on demand', async () => {
    const t = await loadEnemyText()
    expect(t.dendroslime.description.ru).toMatch(/слайм/i)
  })
})

describe('archive text markup', () => {
  it('holds only markup the site renders: <i>..</i> and {F#..}{M#..}, no "#" flags', async () => {
    const all = await loadEnemyText()
    const strings = Object.values(all).flatMap((t) => [t.description.en, t.description.ru, ...(t.tips?.en ?? []), ...(t.tips?.ru ?? [])])
    for (const s of strings) {
      const rest = s.replace(/<\/?i>/g, '').replace(/\{[FM]#[^}]*\}/g, '')
      expect(rest).not.toMatch(/<[^>]*>|\{[^}]*\}|\\n|^#|\n#/)
      expect((s.match(/<i>/g) ?? []).length).toBe((s.match(/<\/i>/g) ?? []).length)
    }
  })
})
