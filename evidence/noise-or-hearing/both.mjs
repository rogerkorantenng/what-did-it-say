// Both speech models side by side: words kept, averaged over 20 listens and then over the 27 clips.
//   node evidence/noise-or-hearing/both.mjs     reads ../listens/paired, untouched.jsonl and second.jsonl; writes both.json
import fs from 'node:fs'
const here = 'evidence/noise-or-hearing/', lines = (f) => fs.readFileSync(here + f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, kept = (l) => 1 - mean(l.lost)
const clips = JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8')).clips
const second = lines('second.jsonl'), plain = lines('untouched.jsonl')

const whisper = clips.map((c) => {
  const { pairs } = JSON.parse(fs.readFileSync(`evidence/listens/paired/${c.id}.json`, 'utf8'))
  return { source: c.source, pairs, untouched: kept(plain.find((r) => r.id === c.id)) }
})
const conformer = clips.map((c) => {
  const rows = second.filter((r) => r.id === c.id)
  return { source: c.source, pairs: rows.filter((r) => r.seed > 0).sort((a, b) => a.seed - b.seed), untouched: kept(rows.find((r) => r.seed === 0).untouched) }
})

// a small seeded generator, so the ranges come out the same every time
let s = 1; const rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
function score(rows) {
  for (const r of rows) if (r.pairs.length !== 20 || r.pairs.some((p, i) => p.seed !== i + 1)) throw new Error('not all 20 pairs')
  const young = rows.map((r) => mean(r.pairs.map((p) => kept(p.young)))), loss = rows.map((r) => mean(r.pairs.map((p) => kept(p.loss)))), gap = young.map((v, i) => v - loss[i])
  const names = [...new Set(rows.map((r) => r.source))], groups = names.map((n) => gap.filter((_, i) => rows[i].source === n))
  const draws = Array.from({ length: 10000 }, () => mean(names.flatMap(() => groups[Math.floor(rand() * names.length)]))).sort((a, b) => a - b)
  const pc = (v) => Math.round(v * 10000) / 100
  return {
    untouched: pc(mean(rows.map((r) => r.untouched))), young: pc(mean(young)), loss: pc(mean(loss)), more_lost: pc(mean(gap)),
    more_lost_range95_by_recording: [pc(draws[250]), pc(draws[9749])], clips_where_loss_took_more: gap.filter((v) => v > 0).length,
    empty_listens: { young: rows.flatMap((r) => r.pairs).filter((p) => !p.young.text.trim()).length, loss: rows.flatMap((r) => r.pairs).filter((p) => !p.loss.text.trim()).length },
  }
}
const result = { clips: clips.length, listens_per_setting: clips.length * 20, words_kept_percent: { whisper: score(whisper), second_model: score(conformer) } }
fs.writeFileSync(here + 'both.json', JSON.stringify(result, null, 1) + '\n')
console.log(JSON.stringify(result, null, 1))
