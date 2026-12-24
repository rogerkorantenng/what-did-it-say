#!/usr/bin/env node
// Puts the questions that passed MORE-RULE.md on the page: the first 10 accepted, in rank order. Nothing is edited on the way.
// Run scripts/page-order.mjs after it: that adds the second model's counts and sets the order the page plays them in.
//   node evidence/question/add-more.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { check } from '../../server/check.mjs';
import { MODEL } from '../../server/prompt.mjs';
import { normalise } from '../../server/words.mjs';
const at = (f) => new URL(f, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f), 'utf8'));
const put = (f, d) => writeFileSync(at(f), `${JSON.stringify(d, null, 1)}\n`);
const { tries } = json('more-replies.json'), verdicts = json('more-verdicts.json'), entries = json('more-index.json');
const saved = json('../../server/saved.json'), index = json('../../public/samples/index.json').filter((c) => !entries.some((e) => e.id === c.id));
const report = [], keep = [];
for (const t of tries) {
  const v = verdicts.find((x) => x.id === t.id);
  if (t.status !== 200 || !t.reply.question) { report.push({ id: t.id, kept: false, why: t.status === 200 ? 'the writer said there is nothing to act on' : `no reply (${t.reply.error})` }); continue; }
  if (!v?.accept) { report.push({ id: t.id, kept: false, why: `rejected by the reader: ${v?.why ?? 'not read'}` }); continue; }
  if (keep.length === 10) { report.push({ id: t.id, kept: false, why: 'accepted, but ten were already in' }); continue; }
  const r = json(`../../public/samples/${t.id}/result.json`), words = r.words.filter((w) => w.before.lost).map((w) => ({ word: w.word, lost: true, heardAs: w.before.heardAs ?? null }));
  const { question, choices, answer, sign } = t.reply, reply = { ask: true, question, choices, answer, sign };
  const bad = check(reply, r.transcript, r.words.map((w) => ({ word: w.word, lost: w.before.lost, heardAs: w.before.heardAs })));
  if (bad.length) throw new Error(`${t.id}: ${bad.map((b) => b.code)}`);
  saved[normalise(r.transcript)] = [{ transcript: r.transcript, words, model: MODEL, from: 'evidence/question/more-replies.json', reply }];
  keep.push(t.id); report.push({ id: t.id, kept: true });
}
const [first, ...rest] = index; // the ferry clip opens the page; the one with nothing to act on comes last
put('../../public/samples/index.json', [first, ...keep.map((id) => entries.find((e) => e.id === id)), ...rest]);
put('../../server/saved.json', saved); put('more-result.json', { asked: tries.length, kept: keep.length, dropped: report.filter((r) => !r.kept).length, clips: report });
console.log(report);
