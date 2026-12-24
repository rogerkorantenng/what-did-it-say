// What src/sign.js flags on the held-out signs. A check added after the test; it changes no score.
//   node evidence/question/sign-missing.mjs
import { readFileSync } from 'node:fs';
import { missingFromSign } from '../../src/sign.js';
const load = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
for (const run of [1, 2, 3]) {
  const raw = Object.assign({}, ...[1, 2, 3, 4].map((p) => load(`raw/heldout-run${run}-${p}.json`)));
  let signs = 0, flagged = 0;
  for (const c of load('cases-heldout.json')) {
    const full = missingFromSign(c.transcript, c.transcript);
    if (Object.values(full).some((l) => l.length)) console.log('FULL WORDING FLAGGED', c.id, full);
    if (!raw[c.id].ask) continue;
    signs++;
    const m = missingFromSign(c.transcript, raw[c.id].sign);
    if (!Object.values(m).some((l) => l.length)) continue;
    flagged++;
    console.log(`run ${run} ${c.id} ${JSON.stringify(m)}\n   said: ${c.transcript}\n   sign: ${raw[c.id].sign}`);
  }
  console.log({ run, signs, flagged });
}
