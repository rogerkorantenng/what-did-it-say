// Fixes the clip list, the words and a hash of every file, using only the rules in PASSMARKS.md C and its dated notes.
// No model is run. Usage, from the project folder: node evidence/real-lift/freeze.mjs
import fs from 'node:fs'
import crypto from 'node:crypto'
import { readWav } from './wav.mjs'

const out = 'evidence/real-lift/frozen.json'
if (fs.existsSync(out)) throw new Error('already frozen')
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const second_hearing = new Set(['grandcentral-track15-repeat'])
const seen = new Set(), clips = [], left_out = []
for (const s of JSON.parse(fs.readFileSync('media/SOURCES.json', 'utf8'))) {
  const why = [], words = s.words ?? ''
  let hash, seconds
  if (!fs.existsSync(s.clip_file ?? '')) why.push('no audio file')
  else {
    hash = sha(fs.readFileSync(s.clip_file))
    seconds = readWav(s.clip_file).length / 16000
    if (seen.has(hash)) why.push('duplicate audio')
    if (seconds > 20.01) why.push('over 20 s')
    if (seconds < 1) why.push('under 1 s')
  }
  if (words.split(/\s+/).filter(Boolean).length < 4) why.push('fewer than 4 words')
  if (/\[unclear\]/i.test(words)) why.push('some words unknown')
  if (second_hearing.has(s.id)) why.push('same announcement played again on the same recording')
  if (!s.licence) why.push('no licence')
  if (why.length) { left_out.push({ id: s.id, why }); continue }
  seen.add(hash)
  clips.push({ id: s.id, source: s.shares_source_with, uploader: s.creator, file: s.clip_file, sha256: hash, seconds: +seconds.toFixed(2), words, words_checked_by: s.words_checked_by ?? null })
}
const engine = Object.fromEntries(['hear', 'lift', 'fft', 'fbank', 'align', 'models'].map((f) => [f, sha(fs.readFileSync(`src/engine/${f}.js`))]))
const body = { clips, left_out, engine }
fs.writeFileSync(out, JSON.stringify({ frozen_at: new Date().toISOString(), sha256_of_list: sha(JSON.stringify(body)), ...body }, null, 1) + '\n')
console.log(clips.length, 'clips', new Set(clips.map((c) => c.source)).size, 'recordings', new Set(clips.map((c) => c.uploader)).size, 'uploaders', left_out)
