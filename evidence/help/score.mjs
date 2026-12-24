// Applies RULE.md to the saved listens.   node evidence/help/score.mjs     writes evidence/help/result.json
import fs from 'node:fs'
import { splitWords } from '../../src/engine/align.js'
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), list = (d) => (Array.isArray(d) ? d : d.cases ?? d.clips)
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, pc = (v) => Math.round(v * 1000) / 10
const clips = json('evidence/real-lift/frozen.json').clips, held = list(json('evidence/question/cases-heldout.json')), real = list(json('evidence/question/cases-real.json'))
const second = fs.readFileSync('evidence/noise-or-hearing/second.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l))
const bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}:]/gu, '')
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1), JUDGES = ['whisper', 'second']
const OPTIONS = { louder: ['louder', 1], slower: ['slower', 1], twice: ['asItIs', 2], louderTwice: ['louder', 2] }
let s = 7; const rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const range = (a) => { a.sort((x, y) => x - y); return [pc(a[Math.floor(a.length * .025)]), pc(a[Math.ceil(a.length * .975) - 1])] }

const rows = clips.map((c) => {
  const words = splitWords(c.words), found = held.find((k) => k.id === c.id) ?? real.find((k) => k.id === c.id)
  const want = new Set(found.keys.flatMap((k) => splitWords(k)).map(bare)), key = words.map((w) => want.has(bare(w)))
  if (!key.some(Boolean)) throw new Error(`${c.id}: no key word found`)
  const lost = {}
  for (const j of JUDGES) {
    const now = j === 'whisper' ? json(`evidence/listens/paired/${c.id}.json`).pairs : second.filter((r) => r.id === c.id && r.seed > 0).sort((a, b) => a.seed - b.seed)
    const new_ = json(`evidence/help/listens/${j}/${c.id}.json`).options
    lost[j] = { asItIs: now.map((p) => p.loss), louder: new_.louder, slower: new_.slower }
    for (const [o, l] of Object.entries(lost[j])) if (l.length !== 20 || l.some((r) => r.lost.length !== words.length)) throw new Error(`${c.id} ${j} ${o}: listens do not fit`)
    if (now.some((p, i) => p.seed !== i + 1)) throw new Error('seeds')
  }
  return { ...c, words, key, lost }
})

// Share of the chosen words caught. times[i] is how often listen i was drawn. Twice: every pair of different listens.
function caught(listens, which, twice, times = SEEDS.map(() => 1)) {
  const idx = which.flatMap((k, i) => (k ? [i] : [])), sq = times.reduce((a, t) => a + t * t, 0)
  return mean(idx.map((i) => {
    let k = 0, kk = 0
    listens.forEach((l, n) => { if (l.lost[i]) { k += times[n]; kk += times[n] ** 2 } })
    return twice === 2 ? 1 - (k * k - kk) / (400 - sq) : 1 - k / 20
  }))
}
const draw = () => { const t = SEEDS.map(() => 0); for (let i = 0; i < 20; i++) t[Math.floor(rand() * 20)]++; return t }

const per_clip = rows.map((r) => ({ id: r.id, recording: r.source, uploader: r.uploader, words: r.words.length, key_words: r.words.filter((_, i) => r.key[i]), judges: {} })), judges = {}
for (const j of JUDGES) {
  const base = rows.map((r) => caught(r.lost[j].asItIs, r.key, 1)), baseAll = rows.map((r) => caught(r.lost[j].asItIs, r.words.map(() => 1), 1))
  rows.forEach((r, i) => { per_clip[i].judges[j] = { asItIs: { key_caught: pc(base[i]) } } })
  judges[j] = { asItIs: { key_caught: pc(mean(base)), all_caught: pc(mean(baseAll)) } }
  for (const [o, [from, n]] of Object.entries(OPTIONS)) {
    const got = rows.map((r) => caught(r.lost[j][from], r.key, n)), all = rows.map((r) => caught(r.lost[j][from], r.words.map(() => 1), n)), gain = got.map((v, i) => v - base[i])
    const by = (f) => { const names = [...new Set(rows.map((r) => r[f]))], g = names.map((m) => gain.filter((_, i) => rows[i][f] === m)); return range(Array.from({ length: 10000 }, () => mean(names.flatMap(() => g[Math.floor(rand() * names.length)])))) }
    judges[j][o] = { key_caught: pc(mean(got)), all_caught: pc(mean(all)), change: pc(mean(gain)), by_recording: by('source'), by_uploader: by('uploader') }
    rows.forEach((r, i) => {
      const rg = range(Array.from({ length: 2000 }, () => { const t = draw(); return caught(r.lost[j][from], r.key, n, t) - caught(r.lost[j].asItIs, r.key, 1, t) })), d = gain[i]
      per_clip[i].judges[j][o] = { key_caught: pc(got[i]), change: pc(d), range: rg, verdict: d >= .1 - 1e-9 && rg[0] > 0 ? 'helped here' : d <= -.1 + 1e-9 && rg[1] < 0 ? 'worse here' : 'no clear change here' }
    })
  }
}
const verdict = Object.fromEntries(Object.keys(OPTIONS).map((o) => {
  const w = judges.whisper[o], b = judges.second[o]
  if (w.change >= 10 && w.by_recording[0] > 0 && w.by_uploader[0] > 0) return [o, b.change > 0 && b.by_recording[0] > 0 ? 'helped' : 'helped one of the two speech models']
  return [o, w.change < 0 && w.by_recording[1] < 0 && w.by_uploader[1] < 0 ? 'made things worse' : 'no clear change']
}))
const count = Object.fromEntries(Object.keys(OPTIONS).map((o) => [o, Object.fromEntries(['helped here', 'no clear change here', 'worse here'].map((v) => [v, per_clip.filter((c) => c.judges.whisper[o].verdict === v).length]))]))
fs.writeFileSync('evidence/help/result.json', JSON.stringify({ rule: 'evidence/help/RULE.md', clips: rows.length, recordings: new Set(rows.map((r) => r.source)).size, listens_per_option: rows.length * 20, verdict, judges, clips_by_verdict_whisper: count, per_clip }, null, 1) + '\n')
console.log(JSON.stringify({ verdict, judges, count }, null, 1))
