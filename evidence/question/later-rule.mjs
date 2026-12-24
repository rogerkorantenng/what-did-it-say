// How many held-out replies would the check added after the test reject?
//   node evidence/question/later-rule.mjs
import { readFileSync } from 'node:fs';
import { answerGivenAway, check } from '../../server/check.mjs';
const load = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const cases = load('cases-heldout.json');
for (const run of [1, 2, 3]) {
  const raw = Object.assign({}, ...[1, 2, 3, 4].map((p) => load(`raw/heldout-run${run}-${p}.json`)));
  let asked = 0, rejected = 0, newly = 0;
  for (const c of cases) {
    const r = raw[c.id];
    if (!r.ask) continue;
    asked++;
    const away = answerGivenAway(r, c.transcript, c.words);
    if (!away.length) continue;
    rejected++;
    const others = check(r, c.transcript, c.words).filter((p) => p.code !== 'answer-given-away');
    newly += !others.length;
    console.log(`run ${run} ${c.id}: "${away.join('", "')}" came through. ${r.choices.map((x) => (x === r.answer ? `[${x}]` : x)).join(' | ')}`);
  }
  console.log({ run, questions: asked, rejectedByNewRule: rejected, ofThosePassedEverythingElse: newly });
}
