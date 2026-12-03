import { describe, expect, it } from 'vitest'
import { matches } from './LibTools'

describe('Allogenes list search', () => {
  it('finds every word of the query in any of the words, ignoring case and ё', () => {
    expect(matches('', ['Ху Тао'])).toBe(true)
    expect(matches('ху хомы', ['Ху Тао: как в игре', 'Посох Хомы'])).toBe(true)
    expect(matches('нёвил', ['Нёвиллет'])).toBe(true)
    expect(matches('невил', ['Нёвиллет'])).toBe(true)
    expect(matches('HOMA', ['Staff of Homa'])).toBe(true)
    expect(matches('ху эмблема', ['Ху Тао', 'Посох Хомы'])).toBe(false)
    expect(matches('тао', [undefined, 'Ху Тао'])).toBe(true)
  })
})
