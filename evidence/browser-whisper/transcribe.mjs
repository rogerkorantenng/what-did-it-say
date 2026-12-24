// Runs the app's Whisper copy over prepared clips. Raw words out, no scoring here.
// Usage: node transcribe.mjs PREPARED_DIR MODEL_ROOT OUT.jsonl [plain | noise] [threads]
import fs from 'node:fs'; import path from 'node:path'
import { pipeline, env } from '@huggingface/transformers'
const [dir, root, out, mode = 'plain', threads = '5'] = process.argv.slice(2)
// Local copy of the WebAssembly runtime the app ships; without this the library mixes two builds of it in Node.
const wasm = env.backends.onnx.wasm; if (wasm) { wasm.wasmPaths = new URL('../../node_modules/onnxruntime-web/dist/', import.meta.url).href; wasm.numThreads = +threads }
env.allowRemoteModels = false; env.localModelPath = path.resolve(root)
const asr = await pipeline('automatic-speech-recognition', 'base', {
  dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: +threads, interOpNumThreads: 1 } })
const [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number) // SHARD=0/2 and 1/2 split the work
const f32 = p => { const b = fs.readFileSync(p); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); return `${r.sig}|${r.db}|${r.draw}` }) : [])
const clips = fs.readFileSync(path.join(dir, 'clips.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter((_, i) => i % parts === part)
for (const c of clips) {
  const x = f32(path.join(dir, c.sig + '.f32')); const runs = []
  if (mode === 'plain') runs.push([null, null, x])
  else {
    const z = f32(path.join(dir, c.sig + '.noise.f32')), n = x.length
    for (const db of [15, 10, 5]) for (let d = 0; d < 3; d++) {
      const y = new Float32Array(n), g = 10 ** (-db / 20); let m = 1e-9
      for (let i = 0; i < n; i++) { y[i] = x[i] + g * z[d * n + i]; m = Math.max(m, Math.abs(y[i])) }
      for (let i = 0; i < n; i++) y[i] *= 0.9 / m
      runs.push([db, d, y])
    }
  }
  for (const [db, draw, y] of runs) {
    if (done.has(`${c.sig}|${db}|${draw}`)) continue
    const t = performance.now(), r = await asr(y)
    fs.appendFileSync(out, JSON.stringify({ sig: c.sig, lis: c.lis, db, draw, text: r.text, ms: Math.round(performance.now() - t) }) + '\n')
  }
}
