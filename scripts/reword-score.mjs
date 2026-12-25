// Scores one listening run of the clearer wording, by the rules in evidence/reword/RULE.md.
//   node scripts/reword-score.mjs replies.json listens.jsonl
import { readFileSync } from 'node:fs';
import { factsCaught, missed } from '../src/caught.js';
import { splitWords } from '../src/engine/align.js';
import { riskOf } from '../src/risk.js';

const [replies, listens] = process.argv.slice(2, 4).map((f) => readFileSync(f, 'utf8'));
const R = JSON.parse(replies), L = listens.split('\n').filter(Boolean).map((l) => JSON.parse(l)), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, pct = (v) => (100 * v).toFixed(1);
// The same resampling every time it is run.
let seed = 20261225; const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const range = (list, of) => { const v = []; for (let i = 0; i < 10000; i++) v.push(of(Array.from(list, () => list[Math.floor(random() * list.length)]))); v.sort((a, b) => a - b); return [v[249], v[9749]]; };

const rows = [], marks = [];
for (const r of R) {
  const before = L.filter((l) => l.id === r.id + '-b').map((l) => l.loss), after = L.filter((l) => l.id === r.id + '-a').map((l) => l.loss);
  if (before.length) { const w = riskOf(r.text), slot = { hit: 0, n: 0, hit2: 0, n2: 0 }; for (const { lost } of before) w.forEach((x, i) => { if (x.marked) { slot.n++; slot.hit += lost[i]; } else if (!x.small) { slot.n2++; slot.hit2 += lost[i]; } }); marks.push(slot); }
  if (!r.reply.script || !after.length || !before.length) continue;
  const share = (list, key, text) => mean(list.map(({ lost, as }) => mean(factsCaught(r.reply.facts, key, splitWords(text), missed(splitWords(text), lost, as)).map(Number))));
  const b = share(before, 'said', r.text), a = share(after, 'now', r.reply.script);
  rows.push({ id: r.id, facts: r.reply.facts.length, noises: `${before.length}/${after.length}`, before: b, after: a, change: a - b, wordsBefore: 1 - mean(before.map((l) => mean(l.lost))), wordsAfter: 1 - mean(after.map((l) => mean(l.lost))), longer: splitWords(r.reply.script).length / splitWords(r.text).length });
}
for (const r of rows) console.log(r.id.padEnd(30), `${r.facts} facts, ${r.noises} noises:`, pct(r.before), '->', pct(r.after), r.change <= 0 ? '  NOT BETTER' : '');
const change = (l) => mean(l.map((r) => r.change)), [lo, hi] = range(rows, change);
console.log(`\n${rows.length} announcements. Facts caught in 100: ${pct(mean(rows.map((r) => r.before)))} before, ${pct(mean(rows.map((r) => r.after)))} after. Change ${pct(change(rows))}, 95% range ${pct(lo)} to ${pct(hi)}. Better in ${rows.filter((r) => r.change > 0).length}, same in ${rows.filter((r) => !r.change).length}, worse in ${rows.filter((r) => r.change < 0).length}.`);
console.log(`Words caught in 100: ${pct(mean(rows.map((r) => r.wordsBefore)))} before, ${pct(mean(rows.map((r) => r.wordsAfter)))} after. The script is ${mean(rows.map((r) => r.longer)).toFixed(2)} times as long.`);
const ratio = (l) => { const s = (k) => l.reduce((t, m) => t + m[k], 0); return (s('hit') / s('n')) / (s('hit2') / s('n2')); }, tot = (k) => marks.reduce((t, m) => t + m[k], 0), [mlo, mhi] = range(marks, ratio);
console.log(`Marked words lost ${pct(tot('hit') / tot('n'))} in 100, other content words ${pct(tot('hit2') / tot('n2'))}: ${ratio(marks).toFixed(2)} times, 95% range ${mlo.toFixed(2)} to ${mhi.toFixed(2)}, ${marks.length} announcements.`);
