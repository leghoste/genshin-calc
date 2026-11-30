// gcsim (AGPLv3, gcsim contributors) in a web worker: loads the gzipped wasm build of gcsim b107b5d (tools/build-gcsim.sh)
// and answers {type:'sample', cfg, seed, id} with gcsim's sample (its full event log) or the reason it failed.
importScripts('wasm_exec.js')
self.onmessage = async (e) => {
  const d = e.data
  if (d.type === 'ready') {
    try {
      const res = await fetch(d.wasm)
      if (!res.ok) throw new Error(`gcsim download failed (${res.status})`)
      let bytes = await res.arrayBuffer()
      // the file is gzipped; some servers already undo that (Content-Encoding: gzip)
      const head = new Uint8Array(bytes, 0, 2)
      if (head[0] === 0x1f && head[1] === 0x8b) bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      const go = new Go()
      const { instance } = await WebAssembly.instantiate(bytes, go.importObject)
      go.run(instance)
      self.postMessage({ type: 'ready' })
    } catch (err) {
      self.postMessage({ type: 'error', reason: String(err && err.message || err) })
    }
    return
  }
  if (d.type === 'sample') {
    try {
      const out = JSON.parse(self.sample(d.cfg, String(d.seed)))
      if (out.error) self.postMessage({ id: d.id, reason: out.error })
      else self.postMessage({ id: d.id, sample: out })
    } catch (err) {
      self.postMessage({ id: d.id, reason: String(err && err.message || err) })
    }
  }
}
