// Levels where speech meets the room noise, and what kind of recording each clip is. No speech model is run.
// Usage: node evidence/real-lift/levels.mjs   (needs ffmpeg for the second opinion)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process'
import { readWav, writeWav } from './wav.mjs'; import { kLevel } from './kweight.mjs'
import { playbackGain, rms, peak } from '../../src/engine/hear.js'; import { lift } from '../../src/engine/lift.js'; import { fft } from '../../src/engine/fft.js'
const { clips } = JSON.parse(fs.readFileSync('evidence/real-lift/frozen.json', 'utf8')), tmp = fs.mkdtempSync(path.join(os.homedir(), '.cache/hearing/evidence/lv-')), r = v => +v.toFixed(3), db = v => 20 * Math.log10(v)
const ff = x => { const p = path.join(tmp, 'x.wav'); writeWav(p, x); const t = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-af', 'apad=pad_dur=0,ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; return +[...t.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)[1] }
const rows = clips.map(c => {
  const x = readWav(c.file), y = lift(x), g = playbackGain(x)               // hear() is given noiseFrom: x for both, so one gain
  const s = 0.3 / peak(x), kx = kLevel(x.map(v => v * g)), ky = kLevel(y.map(v => v * g))
  const n = x.length, re = Float64Array.from(x), im = new Float64Array(n); fft(re, im)
  const bands = [100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300].map(f => { let p = 0; for (let k = Math.ceil(f / 2 ** (1 / 6) * n / 16000); k < Math.min(n / 2, f * 2 ** (1 / 6) * n / 16000); k++) p += re[k] ** 2 + im[k] ** 2; return [f, 10 * Math.log10(p + 1e-20)] })
  const top = Math.max(...bands.map(b => b[1])), highest = Math.max(...bands.filter(b => b[1] > top - 40).map(b => b[0]))
  const fr = []; for (let i = 0; i + 320 <= n; i += 320) fr.push(db(rms(x.subarray(i, i + 320)) + 1e-9)); fr.sort((a, b) => a - b)
  const spread = fr[Math.floor(fr.length * .9)] - fr[Math.floor(fr.length * .1)]
  return { id: c.id, k_original: r(kx), k_lifted: r(ky), k_change: r(ky - kx), ffmpeg_change: r(ff(y.map(v => v * s)) - ff(x.map(v => v * s))), rms_change: r(db(rms(y) / rms(x))), peak_change: r(db(peak(y) / peak(x))), highest_band: highest, low_bandwidth: highest < 4000, loud_to_soft_db: r(spread), already_noisy: spread < 20 }
})
fs.writeFileSync('evidence/real-lift/levels.json', JSON.stringify(rows, null, 1)); console.table(rows)
