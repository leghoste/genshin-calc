// gcsim in the browser (AGPLv3, gcsim contributors; built from source by tools/build-gcsim.sh at cc504297), served from public/gcsim and
// loaded on first use. A sample is one simulated run with gcsim's full event log.
export interface GcsimLog { event: string; frame: number; char_index: number; msg: string; logs: Record<string, unknown> }
export interface GcsimSample { logs: GcsimLog[] }
type Reply = { id?: number; type?: string; reason?: string; sample?: GcsimSample }

let worker: Worker | undefined
let ready: Promise<void> | undefined
let started = false
/** whether gcsim is up already (a run then has no download stage) */
export const gcsimLoaded = () => started
const pending = new Map<number, (r: Reply) => void>()
let nextId = 1

export const GCSIM_VERSION = 'cc504297b85e86172a4744a94ef55522bed2644f'

/** start gcsim once (downloads its engine, ~45 MB uncompressed) */
export function loadGcsim(): Promise<void> {
  if (ready) return ready
  const base = `${import.meta.env.BASE_URL}gcsim/`
  ready = new Promise((resolve, reject) => {
    worker = new Worker(`${base}worker.js`)
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const d = e.data
      if (d.id !== undefined) { pending.get(d.id)?.(d); pending.delete(d.id); return }
      if (d.type === 'ready') { started = true; resolve() }
      else if (d.type === 'error' || d.type === 'failed') reject(new Error(d.reason ?? 'gcsim failed to start'))
    }
    worker.onerror = (e) => reject(new Error(e.message))
    worker.postMessage({ type: 'ready', wasm: `${base}main.wasm.gz` })
  })
  return ready
}

/** one gcsim run of `cfg`; rejects with gcsim's reason when the config does not run */
export async function gcsimSample(cfg: string, seed = 1): Promise<GcsimSample> {
  await loadGcsim()
  const id = nextId++
  const r = await new Promise<Reply>((res) => { pending.set(id, res); worker!.postMessage({ type: 'sample', cfg, seed: String(seed), id }) })
  if (!r.sample) throw new Error(r.reason ?? 'gcsim failed')
  return r.sample
}
