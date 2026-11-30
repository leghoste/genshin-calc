import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { LOCAL_LEGENDS, localLegend } from './localLegends'
import { galleryEnemy, statsAt } from './enemyGallery'
import { THEME_NAME } from './weaponThemes'

const PUB = join(__dirname, '..', '..', 'public', 'img')

describe('local legends', () => {
  it('has every legend of the wiki list, unique keys, a portrait and a card each', () => {
    expect(LOCAL_LEGENDS.length).toBe(61)
    expect(new Set(LOCAL_LEGENDS.map((l) => l.key)).size).toBe(61)
    for (const l of LOCAL_LEGENDS) {
      expect(existsSync(join(PUB, l.img)), l.img).toBe(true)
      expect(existsSync(join(PUB, l.imgLarge)), l.imgLarge).toBe(true)
      expect(existsSync(join(PUB, 'n', l.theme[0] + '.webp')), l.theme[0]).toBe(true)
      if (l.base) expect(galleryEnemy(l.base), l.base).toBeTruthy()
      expect(l.name.ru).toBeTruthy()
    }
    expect(THEME_NAME[localLegend('prismslime')!.theme[0]].en).toBe('Celebration: Vastness')
  })
  it('levels like the gallery: Prism Slime at 100', () => {
    const s = localLegend('prismslime')!.stats![0]
    expect(s.hp).toEqual([1673.5488, 'hp2'])
    expect(statsAt(s, 100).hp).toBeGreaterThan(s.hp[0])
    expect(s.states!.map((x) => x.res.physical)).toEqual([0.55, -0.2])
  })
  it('is far tougher than its base enemy', () => {
    for (const l of LOCAL_LEGENDS) {
      const b = l.base && galleryEnemy(l.base)
      if (!b || !l.stats) continue
      const base = statsAt(b.variants[b.primary], 90).hp
      for (const s of l.stats) expect(statsAt(s, 90).hp, l.key).toBeGreaterThan(base)
    }
  })
})
