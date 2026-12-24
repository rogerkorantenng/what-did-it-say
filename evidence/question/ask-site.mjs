#!/usr/bin/env node
// Asks a running copy of the site for new questions, one request for each clip, and keeps every reply as it came.
//   SITE=http://127.0.0.1:5298 node evidence/question/ask-site.mjs <file for replies> <id> [<id> ...]
// Each id is a folder in public/samples. A request does not say "prepared", so the live question writer answers.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { requestFor } from '../../src/question.js';
const [file, ...ids] = process.argv.slice(2), all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { note: '', tries: [] };
for (const id of ids) {
  const result = JSON.parse(readFileSync(new URL(`../../public/samples/${id}/result.json`, import.meta.url))), t = Date.now();
  const r = await fetch(new URL('/api/question', process.env.SITE), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(requestFor(result)) });
  all.tries.push({ id, at: new Date(t).toISOString(), seconds: +((Date.now() - t) / 1000).toFixed(1), status: r.status, lost: result.words.filter((w) => w.before.lost).map((w) => w.word), reply: await r.json() });
  writeFileSync(file, JSON.stringify(all, null, 1) + '\n'); console.log(JSON.stringify(all.tries.at(-1)));
}
