// The second speech model on the same clips, the same 20 pairs of sounds and the same word count as Whisper.
//   node evidence/noise-or-hearing/second.mjs MODELS_DIR     writes second.jsonl (stops and resumes safely)
// The pairs come from hearThree with the settings and seeds of scripts/paired-listens.mjs.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import ort from 'onnxruntime-node'
import { readWav } from '../real-lift/wav.mjs'
import { align, splitWords } from '../../src/engine/align.js'
import { hearThree } from '../../src/engine/hear.js'
import { lift } from '../../src/engine/lift.js'
import { loadSecond } from '../../src/engine/models.js'

const dir = path.join(process.argv[2], 'second-small'), out = 'evidence/noise-or-hearing/second.jsonl'
const [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number)
const listen = await loadSecond(ort, fs.readFileSync(path.join(dir, 'model.int8.onnx')), fs.readFileSync(path.join(dir, 'tokens.txt'), 'utf8'))
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l); return r.id + '|' + r.seed }) : [])
const sixteen = (x) => Float32Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))) / 32768)
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

for (const c of JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8')).clips.filter((_, i) => i % parts === part)) {
  if (sha(fs.readFileSync(c.file)) !== c.sha256) throw new Error(`${c.file} has changed since the freeze`)
  const x = readWav(c.file), y = lift(x), words = splitWords(c.words)
  const one = async (sound) => { const { text } = await listen(sound); return { text, lost: align(words, splitWords(text)).map((w) => +w.lost) } }
  if (!done.has(c.id + '|0')) fs.appendFileSync(out, JSON.stringify({ id: c.id, seed: 0, untouched: await one(x) }) + '\n')
  for (let seed = 1; seed <= 20; seed++) {
    if (done.has(c.id + '|' + seed)) continue
    const s = hearThree(x, y, { hearing: 'quarter70s', room: 'busy', seed })
    fs.appendFileSync(out, JSON.stringify({ id: c.id, seed, young: await one(sixteen(s.normal)), loss: await one(sixteen(s.before)) }) + '\n')
  }
  console.log(c.id)
}
process.exit(0)
