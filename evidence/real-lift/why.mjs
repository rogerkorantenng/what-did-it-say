// Extra run after the verdict: was it the peak limit, the tone, or only loudness? See the last dated note on test C.
// Usage, from the project folder: SHARD=0/6 ORT_THREADS=1 node evidence/real-lift/why.mjs MODELS_DIR OUT.jsonl
import fs from 'node:fs'
import path from 'node:path'
import { readWav } from './wav.mjs'
import { kLevel } from './kweight.mjs'
import { hearPair, rms } from '../../src/engine/hear.js'
import { treble } from '../../src/engine/lift.js'
import { align, splitWords } from '../../src/engine/align.js'
import { loadSecond } from '../../src/engine/models.js'

const [models, out] = process.argv.slice(2)
const [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number)
const { default: ort } = await import('onnxruntime-node')
const dir = path.join(models, 'second-small')
const listen = await loadSecond(ort, fs.readFileSync(path.join(dir, 'model.int8.onnx')), fs.readFileSync(path.join(dir, 'tokens.txt'), 'utf8'))
const db = (v) => 10 ** (v / 20)
const { clips } = JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8'))
for (const c of clips.filter((_, i) => i % parts === part)) {
  const x = readWav(c.file), t = treble(x), ref = splitWords(c.words)
  const toK = db(kLevel(x) - kLevel(t)), toRms = rms(x) / rms(t)
  const byRms = t.map((v) => v * toRms), louder = kLevel(byRms) - kLevel(x), up = db(louder)
  const versions = { 'lift, no peak limit': t.map((v) => v * toK), 'lift, same RMS': byRms, 'flat, as loud as same-RMS lift': x.map((v) => v * up) }
  for (let seed = 1; seed <= 8; seed++) for (const [version, sound] of Object.entries(versions)) {
    const { after } = hearPair(x, sound, { hearing: 'quarter70s', room: 'busy', seed })
    const { text } = await listen(after)
    fs.appendFileSync(out, JSON.stringify({ id: c.id, seed, version, louder_db: +louder.toFixed(2), text, lost: align(ref, text).map((w) => +w.lost) }) + '\n')
  }
}
process.exit(0)
