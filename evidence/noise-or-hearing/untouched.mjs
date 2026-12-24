// One listen by the page's Whisper to each frozen recording with nothing added.
// Usage, from the project folder: ORT_THREADS=2 node evidence/noise-or-hearing/untouched.mjs MODELS_DIR
import fs from 'node:fs'
import path from 'node:path'
import * as transformers from '@huggingface/transformers'
import { readWav } from '../real-lift/wav.mjs'
import { align, splitWords } from '../../src/engine/align.js'
import { loadWhisper } from '../../src/engine/models.js'

transformers.env.allowRemoteModels = false
transformers.env.localModelPath = path.resolve(process.argv[2]) + '/'
const whisper = await loadWhisper(transformers, { id: 'base' })
const rows = []
for (const c of JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8')).clips) {
  const { text } = await whisper(readWav(c.file))
  rows.push(JSON.stringify({ id: c.id, text, lost: align(splitWords(c.words), text).map((w) => +w.lost) }))
}
fs.writeFileSync('evidence/noise-or-hearing/untouched.jsonl', rows.join('\n') + '\n')
process.exit(0)
