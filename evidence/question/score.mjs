// node evidence/question/score.mjs cases-fresh.json raw/fresh-1.json raw/fresh-2.json ...
import { readFileSync } from 'node:fs';
import { check } from '../../server/check.mjs';
import { contains, tokens } from '../../server/words.mjs';
const load = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const [cases, ...raws] = process.argv.slice(2);
const raw = Object.assign({}, ...raws.map(load));
// The spoken words the answer stands for, so "10:45" covers "quarter" and "eleven", and "65" covers "sixty".
function span(transcript, answer) {
  const w = transcript.split(/\s+/);
  for (let len = 1; len <= w.length; len++) for (let i = 0; i + len <= w.length; i++)
    if (contains(w.slice(i, i + len).join(' '), answer)) return w.slice(i, i + len).flatMap(tokens);
  return [];
}
const n = { all: 0, first: 0, key: 0, one: 0, lost: 0, auto: 0 };
for (const c of load(cases)) {
  const r = raw[c.id];
  if (!r) { console.log(`${c.id} NO REPLY`); continue; }
  const p = check(r, c.transcript, c.words), a = new Set(span(c.transcript, r.answer));
  const hit = (w) => tokens(w).some((t) => a.has(t));
  const key = !!c.keys?.some(hit), lost = c.words.some((w) => w.lost && hit(w.word));
  const rivals = r.choices.filter((x) => x !== r.answer && contains(c.transcript, x));
  n.all++; n.first += !p.length; n.key += key; n.one += !rivals.length; n.lost += lost; n.auto += !p.length && key && !rivals.length;
  console.log(`\n${c.id} ${p.length ? `FAIL ${p.map((x) => `${x.code}(${x.detail})`).join(' ')}` : 'checks ok'}${c.keys && !key ? ' NOT-A-KEY-ITEM' : ''}${rivals.length ? ` SAID-TOO: ${rivals}` : ''}${lost ? '' : ' (not a lost word)'}`);
  console.log(`  ${c.transcript.slice(0, 200)}  lost: ${c.words.filter((w) => w.lost).map((w) => `${w.word}>${w.heardAs ?? '-'}`).join(', ')}`);
  console.log(`  ask=${r.ask} about=${r.about}\n  Q ${r.question}\n  ${r.choices.map((x) => (x === r.answer ? `[${x}]` : x)).join(' | ')}\n  if missed: ${r.ifMissed}\n  sign: ${r.sign}`);
}
console.log('\n', n);
