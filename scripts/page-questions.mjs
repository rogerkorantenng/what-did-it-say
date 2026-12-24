// Writes src/page-questions.json: the saved question and sign for each announcement on the page, as the route would give them.
// They ship with the page, so only a visitor's own announcement needs the server. Run it after the samples or server/saved.json change.
//   node scripts/page-questions.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { makeHandler, readInput } from '../server/question.mjs';
import { normalise } from '../server/words.mjs';
import { requestFor } from '../src/question.js';

const at = (f) => new URL(`../${f}`, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f), 'utf8'));
export async function pageQuestions() {
  const out = {}, handler = makeHandler({ env: { QUESTION_MODE: 'saved' } });
  for (const { id } of json('public/samples/index.json')) {
    const body = { ...requestFor(json(`public/samples/${id}/result.json`)), prepared: true };
    const reply = await new Promise((done) => handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body }, { writeHead() {}, end: (s) => done(JSON.parse(s)) }));
    if (reply.source !== 'saved') throw new Error(`${id}: no saved reply`);
    out[normalise(readInput(body).transcript)] = reply;
  }
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) writeFileSync(at('src/page-questions.json'), `${JSON.stringify(await pageQuestions(), null, 1)}\n`);
