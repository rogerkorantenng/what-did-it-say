// Fixes the clip list, the words and a hash of every file, using only the rules in PASSMARKS.md C. No model is run.
// Usage: node evidence/real-lift/freeze.mjs   (from the project folder)
import fs from 'node:fs'; import crypto from 'node:crypto'; import { readWav } from './wav.mjs'
const out = 'evidence/real-lift/frozen.json'
if (fs.existsSync(out)) throw new Error('already frozen')
const sha = b => crypto.createHash('sha256').update(b).digest('hex'), seen = new Set(), clips = [], left_out = []
for (const s of JSON.parse(fs.readFileSync('media/SOURCES.json', 'utf8'))) {
  const why = []; let hash, sec
  if (!fs.existsSync(s.clip_file ?? '')) why.push('no audio file')
  else { hash = sha(fs.readFileSync(s.clip_file)); sec = readWav(s.clip_file).length / 16000; if (seen.has(hash)) why.push('duplicate audio'); if (sec > 20.01) why.push('over 20 s'); if (sec < 1) why.push('under 1 s') }
  if ((s.words ?? '').split(/\s+/).filter(Boolean).length < 4) why.push('fewer than 4 words')
  if (!s.licence) why.push('no licence')
  if (why.length) { left_out.push({ id: s.id, why }); continue }
  seen.add(hash); clips.push({ id: s.id, source: s.shares_source_with || s.page_url || s.id, file: s.clip_file, sha256: hash, seconds: +sec.toFixed(2), words: s.words, words_checked_by: s.words_checked_by ?? null })
}
const body = { clips, left_out }
fs.writeFileSync(out, JSON.stringify({ frozen_at: new Date().toISOString(), sha256_of_list: sha(JSON.stringify(body)), ...body }, null, 1))
console.log(clips.length, 'clips,', new Set(clips.map(c => c.source)).size, 'sources, left out', left_out)
