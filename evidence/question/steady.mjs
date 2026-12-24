// How steady are repeated runs?  node evidence/question/steady.mjs cases-heldout.json heldout-run 3 4
//   (raw/heldout-run1-1.json ... raw/heldout-run3-4.json)
import { existsSync, readFileSync } from 'node:fs';
import { normalise } from '../../server/words.mjs';
const url = (f) => new URL(f, import.meta.url);
const load = (f) => JSON.parse(readFileSync(url(f), 'utf8'));
const [file, name, runs, parts] = process.argv.slice(2);
const all = Array.from({ length: +runs }, (_, r) => Object.assign({}, ...Array.from({ length: +parts }, (_, p) => `raw/${name}${r + 1}-${p + 1}.json`).filter((f) => existsSync(url(f))).map(load)));
let answers = 0, signs = 0, n = 0;
for (const c of load(file)) {
  const got = all.map((a) => a[c.id]).filter(Boolean);
  const A = new Set(got.map((r) => normalise(r.answer))), S = new Set(got.map((r) => normalise(r.sign)));
  n++; answers += A.size === 1; signs += S.size === 1;
  console.log(`${c.id}: ${got.length} runs, ${A.size} different answer${A.size > 1 ? 's' : ''}, ${S.size} different sign${S.size > 1 ? 's' : ''}`);
  if (S.size > 1) for (const r of got) console.log(`   ${r.sign}`);
}
console.log({ announcements: n, sameAnswerEveryRun: answers, sameSignEveryRun: signs });
