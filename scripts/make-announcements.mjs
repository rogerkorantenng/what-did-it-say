// The ready examples of "Check my announcement": src/announcements.json and the sounds in public/announce/.
//   node scripts/make-announcements.mjs examples.json wavs/ models/
// examples.json: [{id, place, about, text, source, reply}], reply as the route gave it. wavs/: <id>-before.wav and <id>-after.wav,
// both read by the same computer voice. Each is heard nine times, in nine noises, and the page gets the middle listen by facts caught.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { factsCaught, missed } from '../src/caught.js';
import { align, splitWords } from '../src/engine/align.js';
import { hearThree } from '../src/engine/hear.js';
import { loadWhisper } from '../src/engine/models.js';

const [list, wavs, models] = process.argv.slice(2), T = await import('@huggingface/transformers'); T.env.allowRemoteModels = false; T.env.localModelPath = models;
const listen = await loadWhisper(T, { id: 'base' }), pipe = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 }), RAW = ['-f', 'f32le', '-ar', '16000', '-ac', '1'];
const read = (from, input) => { const b = pipe([...from, ...RAW, '-'], input); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/** Each stretch between two breaths is heard on its own, so that a second saying is heard afresh. Cuts come from the clean voice. */
function breaths(x) {
  const w = 320, quiet = [], out = []; let at = 0;
  for (let i = 0; i + w <= x.length; i += w) { let e = 0; for (let j = i; j < i + w; j++) e += x[j] * x[j]; quiet.push(Math.sqrt(e / w) < .004); }
  for (let i = 0; i < quiet.length; i++) if (quiet[i]) { let j = i; while (j < quiet.length && quiet[j]) j++; const m = Math.floor((i + j) / 2) * w; if (j - i >= 11 && m - at >= 40000 && x.length - m >= 32000) { out.push([at, m]); at = m; } i = j; }
  return [...out, [at, x.length]];
}
mkdirSync('public/announce', { recursive: true }); const out = [];
for (const x of JSON.parse(readFileSync(list, 'utf8'))) {
  const side = {};
  for (const [when, key, text] of [['before', 'said', x.text], ['after', 'now', x.reply.script]]) {
    const clean = read(['-i', `${wavs}/${x.id}-${when}.wav`]), words = splitWords(text), all = [];
    for (let seed = 1; seed <= 9; seed++) {
      const y = hearThree(clean, null, { hearing: 'quarter70s', room: 'packed', seed }).before, mp3 = pipe([...RAW, '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', '-'], Buffer.from(y.buffer, y.byteOffset, y.byteLength));
      const played = read(['-i', '-'], mp3); let heard = '';
      for (const [a, b] of breaths(clean)) { const r = await listen(played.subarray(a, b)); if (!r.invented) heard += ` ${r.text}`; }
      const got = align(words, splitWords(heard)), facts = factsCaught(x.reply.facts, key, words, missed(words, got.map((w) => w.lost), got.map((w) => w.heardAs))); all.push({ seed, facts, heard: heard.trim(), mp3, n: facts.filter(Boolean).length });
    }
    const middle = [...all].sort((a, b) => a.n - b.n || a.seed - b.seed)[4]; writeFileSync(`public/announce/${x.id}-${when}.mp3`, middle.mp3);
    side[when] = { facts: middle.facts, heard: middle.heard, noise: middle.seed, all: all.map((l) => l.n) }; console.log(x.id, when, middle.n, 'of', x.reply.facts.length, all.map((l) => l.n).join(' '), '|', middle.heard);
  }
  out.push({ ...x, ...side });
}
writeFileSync('src/announcements.json', JSON.stringify(out, null, 1) + '\n'); process.exit(0);
