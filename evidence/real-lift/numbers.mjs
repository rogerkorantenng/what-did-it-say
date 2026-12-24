// Adds the lift test's quotable figures to evidence/numbers.json and prints the clip table for REAL-LIFT.md.
// Usage, from the project folder: node evidence/real-lift/numbers.mjs
import fs from 'node:fs'
const from = 'evidence/real-lift/result.json', out = 'evidence/numbers.json'
const r = JSON.parse(fs.readFileSync(from, 'utf8')).small, all = JSON.parse(fs.readFileSync(out, 'utf8')), n = (value, extra = {}) => ({ value, ...extra, from })
const m = r.lifted_minus_original, l = r.louder_minus_original
all.treble_lift = {
  verdict: n(r.verdict), clips: n(m.clips), recordings: n(9, {}), listens_per_version: n(m.clips * 8),
  kept_percent_original: n(r.words_kept.original), kept_percent_lifted: n(r.words_kept.lifted),
  change_points: n(m.gain, { range95_by_clip: m.by_clip, range95_by_recording: m.by_recording }),
  clips_worse: n(m.clips_worse), clips_better: n(m.clips_better), clips_same: n(m.clips_same), words_newly_lost: n(r.words_newly_lost), words_in_all: n(r.words_total),
  six_db_louder_change_points: n(l.gain, { range95_by_clip: l.by_clip, range95_by_recording: l.by_recording, note: 'exploratory' }),
  may_say: `We expected lifting the treble to help. On ${m.clips} real announcements, in our simulation, it made things worse: a second speech model caught ${Math.abs(m.gain).toFixed(0)} fewer words in every 100, and ${m.clips_worse} of the ${m.clips} got worse.`,
  may_not_say: 'that the lift helps, on average or in general; that turning it up is proven to help people',
}
all.treble_lift.recordings.from = 'evidence/real-lift/frozen.json'
fs.writeFileSync(out, JSON.stringify(all, null, 1) + '\n')
console.log(all.treble_lift.may_say)
for (const p of JSON.parse(fs.readFileSync('evidence/real-lift/per-clip.json', 'utf8')).small.sort((a, b) => a.change - b.change)) {
  console.log(`| ${p.id} | ${p.kept_before_percent} | ${p.kept_after_percent} | ${p.change > 0 ? '+' : ''}${p.change} | ${p.level_change_db.toFixed(1)} | ${p.already_noisy ? 'yes' : 'no'} | ${p.newly_lost.map((w) => w.replace(/[.,]/g, '')).join(', ')} |`)
}
