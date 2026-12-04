import { afterEach, describe, expect, it, vi } from 'vitest'
import { CODE_ALPHABET, TransferError, codeFromRoute, keysFor, newCode, normCode, receiveBox, seal, sendBox, showCode, tidyCode, unseal } from './transfer'

describe('transfer codes', () => {
  it('a new code is 8 characters of the alphabet, every letter reachable', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const c = newCode()
      expect(c).toMatch(new RegExp(`^[${CODE_ALPHABET}]{8}$`))
      for (const ch of c) seen.add(ch)
    }
    expect(seen.size).toBe(CODE_ALPHABET.length)
    // bytes past the last whole multiple of 31 are thrown away (no bias)
    let k = 0
    const rand = (n: number) => Uint8Array.from({ length: n }, () => [255, 248, 0, 30, 31, 247][k++ % 6])
    expect(newCode(rand)).toBe('2Z2Z2Z2Z')
  })
  it('typing is forgiving: case, dashes, spaces and Cyrillic look-alikes', () => {
    expect(normCode('abcd-efgh')).toBe('ABCDEFGH')
    expect(normCode(' 2345 6789 ')).toBe('23456789')
    expect(normCode('АВСЕ-КМНР')).toBe('ABCEKMHP')
    expect(normCode('ТХУЗ2345')).toBe('TXY32345')
    expect(normCode('ABCD-EFG')).toBeNull()
    expect(normCode('ABCD-EFG0')).toBeNull()
    expect(normCode('ABCD-EFGI')).toBeNull()
    expect(tidyCode('abcde')).toBe('ABCD-E')
    expect(tidyCode('abcd-efgh-xyz')).toBe('ABCD-EFGH')
    expect(tidyCode('ав')).toBe('AB')
    expect(showCode('ABCDEFGH')).toBe('ABCD-EFGH')
  })
  it('the QR link puts the code after #', () => {
    expect(codeFromRoute('/transfer?c=ABCD-EFGH')).toBe('ABCDEFGH')
    expect(codeFromRoute('/transfer?c=abcd efgh')).toBe('ABCDEFGH')
    expect(codeFromRoute('/transfer')).toBe('')
    expect(codeFromRoute('/transfer?c=nope')).toBe('')
    expect(codeFromRoute('/library')).toBeNull()
    expect(codeFromRoute('/transferx')).toBeNull()
  })
})

describe('sealing', () => {
  it('the id and key come from the code alone', async () => {
    const a = await keysFor('ABCDEFGH'), b = await keysFor('ABCDEFGH'), c = await keysFor('ABCDEFGJ')
    expect(a.id).toBe(b.id)
    expect(a.id).not.toBe(c.id)
    expect(a.id).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
  it('seals and opens; another code does not open it', async () => {
    const { key } = await keysFor('ABCDEFGH')
    const value = { hello: 'мир', n: [1, 2, 3], big: 'x'.repeat(50_000) }
    const bytes = await seal(value, key)
    expect([...bytes.slice(0, 4)]).toEqual([0x4e, 0x4b, 1, 1])
    // gzip: 50 000 repeated letters pack small
    expect(bytes.length).toBeLessThan(2000)
    expect(await unseal(bytes, key)).toEqual(value)
    const other = (await keysFor('ABCDEFGJ')).key
    await expect(unseal(bytes, other)).rejects.toMatchObject({ why: 'format' })
    const broken = bytes.slice(); broken[30] ^= 1
    await expect(unseal(broken, key)).rejects.toBeInstanceOf(TransferError)
  })
})

describe('the box', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  /** the Worker's behaviour in a few lines: PUT stores, the first GET takes, then nothing */
  const fakeBox = () => {
    const boxes = new Map<string, Uint8Array>()
    return vi.fn(async (url: string, init?: RequestInit) => {
      const id = /\/t\/([^/]+)/.exec(url)![1]
      if (init?.method === 'PUT') {
        if (boxes.has(id)) return new Response('{"error":"taken"}', { status: 409 })
        boxes.set(id, init.body as Uint8Array)
        return new Response(JSON.stringify({ owner: 'o', exp: Date.now() + 600_000 }), { status: 201 })
      }
      const b = boxes.get(id)
      if (!b) return new Response('{"error":"none"}', { status: 404 })
      boxes.delete(id)
      return new Response(b as BodyInit, { status: 200 })
    })
  }
  it('what one device sends, the other takes once', async () => {
    vi.stubGlobal('fetch', fakeBox())
    const sent = await sendBox({ library: { chars: [{ id: 'a', key: 'HuTao' }] } })
    expect(sent.code).toHaveLength(8)
    expect(await receiveBox(sent.code)).toEqual({ library: { chars: [{ id: 'a', key: 'HuTao' }] } })
    await expect(receiveBox(sent.code)).rejects.toMatchObject({ why: 'none' })
  })
  it('names the failures', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429, headers: { 'Retry-After': '300' } })))
    await expect(receiveBox('ABCDEFGH')).rejects.toMatchObject({ why: 'rate', retry: 300 })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    await expect(receiveBox('ABCDEFGH')).rejects.toMatchObject({ why: 'network' })
  })
})
