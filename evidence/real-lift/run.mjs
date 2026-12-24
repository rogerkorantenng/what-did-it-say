// Plays every frozen clip through the app's own engine, original and lifted, and writes down what each model heard.
// Usage, from the project folder: node evidence/real-lift/run.mjs JUDGE SETTINGS MODELS_DIR OUT.jsonl
//   JUDGE     small (the shipped second model) | large | whisper
//   SETTINGS  default (quarter70s, busy) | rest (the other eight)
// SHARD=0/6 ... 5/6 splits the clips; ORT_THREADS sets threads. Stops and resumes safely.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { readWav } from './wav.mjs'
import { kLevel } from './kweight.mjs'
import { hearPair, HEARING, ROOMS } from '../../src/engine/hear.js'
import { lift } from '../../src/engine/lift.js'
import { align, splitWords } from '../../src/engine/align.js'
import { loadSecond, loadWhisper } from '../../src/engine/models.js'

const [judge, which, models, out] = process.argv.slice(2)
const [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number)
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const frozen = JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8'))
for (const [f, h] of Object.entries(frozen.engine)) if (sha(fs.readFileSync(`src/engine/${f}.js`)) !== h) throw new Error(`src/engine/${f}.js has changed since the freeze`)

let listen
if (judge === 'whisper') {
  const transformers = await import('@huggingface/transformers')
  transformers.env.allowRemoteModels = false
  transformers.env.localModelPath = path.resolve(models) + '/'
  listen = await loadWhisper(transformers, { id: 'base' })
} else {
  const dir = path.join(models, judge === 'small' ? 'second-small' : 'second')
  const { default: ort } = await import('onnxruntime-node')
  listen = await loadSecond(ort, fs.readFileSync(path.join(dir, 'model.int8.onnx')), fs.readFileSync(path.join(dir, 'tokens.txt'), 'utf8'))
}

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]
const settings = Object.keys(HEARING).flatMap((h) => Object.keys(ROOMS).map((r) => [h, r]))
  .filter(([h, r]) => (h === 'quarter70s' && r === 'busy') === (which === 'default'))
const key = (r) => [r.id, r.hearing, r.room, r.seed, r.version].join('|')
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => key(JSON.parse(l))) : [])
const db = (v) => 10 ** (v / 20)

for (const c of frozen.clips.filter((_, i) => i % parts === part)) {
  if (sha(fs.readFileSync(c.file)) !== c.sha256) throw new Error(`${c.file} has changed since the freeze`)
  const x = readWav(c.file), y = lift(x), ref = splitWords(c.words)
  const same = db(kLevel(y) - kLevel(x)), up = db(6)
  const versions = { lifted: y, flat: x.map((v) => v * same), louder: x.map((v) => v * up) }
  const note = async (row, sound) => {
    if (done.has(key(row))) return
    const { text } = await listen(sound)
    fs.appendFileSync(out, JSON.stringify({ ...row, judge, text, lost: align(ref, text).map((w) => +w.lost) }) + '\n')
  }
  if (which === 'default') {
    await note({ id: c.id, hearing: null, room: null, seed: null, version: 'untouched' }, x)
    await note({ id: c.id, hearing: null, room: null, seed: null, version: 'untouched lifted' }, y)
  }
  for (const [hearing, room] of settings) for (const seed of SEEDS) {
    for (const [version, sound] of Object.entries(versions)) {
      const { before, after } = hearPair(x, sound, { hearing, room, seed }) // the app's call: noise and volume come from x for both
      if (version === 'lifted') await note({ id: c.id, hearing, room, seed, version: 'original' }, before)
      await note({ id: c.id, hearing, room, seed, version }, after)
    }
  }
}
process.exit(0)
