// Adds this test's quotable figures to evidence/numbers.json. Usage, from the project folder: node evidence/noise-or-hearing/numbers.mjs
import fs from 'node:fs'
const from = 'evidence/noise-or-hearing/result.json', out = 'evidence/numbers.json'
const r = JSON.parse(fs.readFileSync(from, 'utf8')), all = JSON.parse(fs.readFileSync(out, 'utf8')), n = (value, extra = {}) => ({ value, ...extra, from })
const k = r.words_kept_percent, part = (p) => n(p.points, { range95_by_recording: p.by_recording, range95_by_uploader: p.by_uploader })
all.noise_or_hearing = {
  clips: n(r.clips), recordings: n(r.recordings), pairs_per_clip: n(20),
  kept_percent_untouched: n(k.untouched), kept_percent_noise_young_hearing: n(k.noise_only), kept_percent_noise_and_hearing_loss: n(k.noise_and_hearing_loss),
  taken_by_noise_points: part(r.parts.taken_by_noise), added_by_hearing_loss_points: part(r.parts.added_by_hearing_loss),
  may_say: `In our simulation, the same announcements in the same noise: Whisper caught ${Math.round(k.noise_only)} of every 100 words with typical young hearing, and ${Math.round(k.noise_and_hearing_loss)} with the hearing loss.`,
  may_not_say: 'that this is what people lose; that most of the loss comes from the hearing loss (the second model does not support it)',
}
fs.writeFileSync(out, JSON.stringify(all, null, 1) + '\n')
console.log(all.noise_or_hearing.may_say)
