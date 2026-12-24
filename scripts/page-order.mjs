#!/usr/bin/env node
// The last step for the announcements on the page. Run it after evidence/question/add-more.mjs.
//   1. Adds what the second speech model lost in the same sounds, counted from evidence/noise-or-hearing/second.jsonl.
//   2. Puts them in order: the opening one, then those of which Whisper caught something with the hearing loss, then those of which it caught nothing.
//      Within each group they keep the order they had. Which announcements are on the page does not change.
//   node scripts/page-order.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(`../${f}`, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f), 'utf8'));
const heard = readFileSync(at('evidence/noise-or-hearing/second.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.seed > 0);

const clips = json('public/samples/index.json').map((c) => {
  const words = json(`public/samples/${c.id}/result.json`).words, rows = heard.filter((r) => r.id === c.id);
  if (rows.length !== c.listens.draws || rows.some((r) => r.loss.lost.length !== words.length)) throw new Error(`${c.id}: the listens do not match`);
  const count = (k) => words.map((_, i) => rows.reduce((n, r) => n + r[k].lost[i], 0));
  const loss = count('loss'), young = count('young'), kept = (l) => Math.round(1000 * (1 - l.reduce((a, b) => a + b, 0) / (words.length * rows.length))) / 10;
  return { c: { ...c, listens: { ...c.listens, second: { loss, young, kept: { loss: kept(loss), young: kept(young) } } } }, nothing: words.every((w) => w.before.lost && !w.before.heardAs) };
});
const [first, ...rest] = clips;
writeFileSync(at('public/samples/index.json'), `${JSON.stringify([first, ...rest.filter((x) => !x.nothing), ...rest.filter((x) => x.nothing)].map((x) => x.c), null, 1)}\n`);
