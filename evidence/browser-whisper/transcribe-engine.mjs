// The 313 clips through the app's own loadWhisper (src/engine/models.js), filters and token limit included.
// Usage: node evidence/browser-whisper/transcribe-engine.mjs PREPARED_DIR MODEL_ROOT OUT.jsonl [threads]
// SHARD=0/2 and SHARD=1/2 split the work. Stops and resumes safely.
import fs from 'node:fs'
import path from 'node:path'
import * as transformers from '@huggingface/transformers'
import { loadWhisper } from '../../src/engine/models.js'

const [dir, root, out, threads = '3'] = process.argv.slice(2)
const [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number)
const wasm = transformers.env.backends.onnx.wasm
wasm.wasmPaths = new URL('../../node_modules/onnxruntime-web/dist/', import.meta.url).href
wasm.numThreads = +threads
transformers.env.allowRemoteModels = false
transformers.env.localModelPath = path.resolve(root) + '/'

const listen = await loadWhisper(transformers, { id: 'base' })
const lines = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
const done = new Set(lines(out).map((r) => r.sig))
for (const c of lines(path.join(dir, 'clips.jsonl')).filter((_, i) => i % parts === part)) {
  if (done.has(c.sig)) continue
  const b = fs.readFileSync(path.join(dir, c.sig + '.f32'))
  const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), t = performance.now()
  const r = await listen(x)
  fs.appendFileSync(out, JSON.stringify({ sig: c.sig, lis: c.lis, text: r.text, raw: r.raw, looped: r.looped, invented: r.invented, ms: Math.round(performance.now() - t) }) + '\n')
}
process.exit(0)
