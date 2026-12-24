// The route's second and last attempt, for use without a key: the same prompt plus the
// production retry note for whatever the first reply failed.
//   node evidence/question/retry.mjs first-reply.json out.txt <result.json...>
import { readFileSync, writeFileSync } from 'node:fs';
import { check } from '../../server/check.mjs';
import { batchText, readCases } from '../../server/saved.mjs';
const [first, out, ...files] = process.argv.slice(2);
const raw = JSON.parse(readFileSync(first, 'utf8'));
const problems = {};
const cases = readCases(files).filter((c) => {
  const p = check(raw[c.id], c.transcript, c.words);
  if (p.length) problems[c.id] = p;
  return p.length;
});
writeFileSync(out, batchText(cases, problems));
console.log(JSON.stringify(problems));
