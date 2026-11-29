// Dumps the formula data of every GO weapon and artifact-set sheet to go-gear.json (run from web/:
// npx vitest run --config ../tools/go-gear/vitest.config.mts). Nodes are GO's wr formula trees, kept as plain JSON.
import { it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(HERE, '../../.cache/go/libs/gi/sheets/src')
const dirs = (d: string) => fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => path.join(d, x.name))
const sheets = (d: string[]) => d.filter((x) => fs.existsSync(path.join(x, 'index.tsx')))

it('extract', async () => {
  const out: { weapons: Record<string, unknown>; sets: Record<string, unknown> } = { weapons: {}, sets: {} }
  const errs: string[] = []
  const load = async (dir: string, into: Record<string, unknown>) => {
    const key = path.basename(dir)
    try {
      const m = (await import(/* @vite-ignore */ path.join(dir, 'index.tsx'))) as { default: { data: unknown; sheet: unknown } }
      into[key] = { data: m.default.data, sheet: m.default.sheet }
    } catch (e) { errs.push(`${key}: ${(e as Error).message.slice(0, 200)}`) }
  }
  for (const d of sheets(dirs(path.join(SRC, 'Weapons')).flatMap(dirs))) await load(d, out.weapons)
  for (const d of sheets(dirs(path.join(SRC, 'Artifacts')))) await load(d, out.sets)
  const json = JSON.stringify(out, (_k, v) => (typeof v === 'function' ? undefined : v))
  fs.writeFileSync(path.join(HERE, 'go-gear.json'), json)
  fs.writeFileSync(path.join(HERE, 'errors.txt'), errs.join('\n'))
  console.log('weapons', Object.keys(out.weapons).length, 'sets', Object.keys(out.sets).length, 'errors', errs.length, '\n' + errs.slice(0, 15).join('\n'))
})
