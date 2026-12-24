// Copies the quotable figures into evidence/numbers.json. Usage: node evidence/browser-whisper/numbers.mjs
import fs from 'node:fs'
const from = 'evidence/browser-whisper/result-engine.json', r = JSON.parse(fs.readFileSync(from)), out = 'evidence/numbers.json', w = r.word_rates.browser
const old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {}, pc = v => Math.round(v * 100), n = (value, extra = {}) => ({ value, ...extra, from })
const whisper = {
  recordings: n(r.clips), listeners: n(r.listeners), words: n(r.words),
  missed_when_whisper_missed_percent: n(pc(w.missed_when_model_missed.p), { range95: w.missed_when_model_missed.by_listener.map(pc) }),
  missed_when_whisper_got_percent: n(pc(w.missed_when_model_got.p), { range95: w.missed_when_model_got.by_listener.map(pc) }),
  correlation_with_listeners: n(+r.correlation.browser.r.toFixed(2), { range95: r.correlation.browser.by_listener.map(v => +v.toFixed(2)) }),
  correlation_haspi: n(+r.correlation.haspi.r.toFixed(2)), correlation_stoi: n(+r.correlation.stoi.r.toFixed(2)),
  may_say: 'In 313 recordings of sentences in noise, heard by 15 people with hearing loss who wore hearing aids, the listener missed ' + `${pc(w.missed_when_model_missed.p)}% of the words Whisper missed, and ${pc(w.missed_when_model_got.p)}% of the words Whisper got. Whisper followed the listeners' scores about as closely as two standard measures, HASPI and STOI.`,
  may_not_say: 'that Whisper beats HASPI or STOI, or the older figures 0.773, 0.77, 75%',
}
fs.writeFileSync(out, JSON.stringify({ ...old, whisper }, null, 1) + '\n'); console.log(fs.readFileSync(out, 'utf8'))
