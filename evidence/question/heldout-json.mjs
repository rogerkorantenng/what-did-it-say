// Writes heldout-result.json, which the page imports: the scorers' counts plus heldout-hand.json.
//   node evidence/question/heldout-json.mjs
// The check added after the test (answer-given-away) is left out, so the score stays as it was.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (f) => fileURLToPath(new URL(f, import.meta.url));
const hand = JSON.parse(readFileSync(at('heldout-hand.json'), 'utf8'));
const ids = JSON.parse(readFileSync(at('cases-heldout.json'), 'utf8')).map((c) => c.id);
const score = (tool, run) => execFileSync('node', [at(tool), 'cases-heldout.json', ...[1, 2, 3, 4].map((p) => `raw/heldout-run${run}-${p}.json`)], { encoding: 'utf8' });
const runs = [1, 2, 3].map((run) => {
  const q = score('score.mjs', run).split('\n'), s = score('sign-score.mjs', run);
  const passed = ids.filter((id) => {
    const line = q.find((l) => l.startsWith(`${id} `));
    if (!line || line.includes('NO REPLY')) throw new Error(`run ${run}: no reply for ${id}`);
    const codes = [...(line.match(/FAIL (.*)/)?.[1] ?? '').matchAll(/([a-z-]+)\(/g)].map((m) => m[1]).filter((c) => c !== 'answer-given-away' && c.includes('-'));
    const rival = line.includes('SAID-TOO') && !hand.questionCleared[run]?.[id];
    return !codes.length && !line.includes('NOT-A-KEY-ITEM') && !rival && !hand.questionFails[run][id];
  }).length;
  return { passed, carries: +s.match(/carryEveryFact: (\d+)/)[1], none: s.split('NO QUESTION').length - 1 };
});
const result = {
  question: { announcements: ids.length, passed: runs[0].passed, mark: 22, runs: runs.map((r) => r.passed) },
  sign: {
    announcements: ids.length, carriesAll: runs[0].carries, byHand: hand.signCarriesAll[1], mark: 22, runs: runs.map((r) => r.carries),
    noSign: runs[0].none, unsaid: hand.signUnsaid[1], handRead: ['byHand', 'unsaid'], from: 'evidence/question/HELDOUT-RESULT.md',
  },
};
writeFileSync(at('heldout-result.json'), `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify(result));
