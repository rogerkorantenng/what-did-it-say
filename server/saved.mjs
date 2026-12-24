// Makes and adds saved replies. Every saved reply is what Claude Haiku 5.5 wrote, unedited.
//
// With a key in the environment, one step:
//   node server/saved.mjs live public/samples/*/result.json
// Without a key, two steps, with any Haiku 5.5 session in between:
//   node server/saved.mjs prompt out.txt public/samples/*/result.json
//   (give out.txt to Haiku; it writes raw.json)
//   node server/saved.mjs add raw.json public/samples/*/result.json
// The inputs are Result files from analyse(), or lists of {id, transcript, words}.
// A reply that fails the code checks is listed and not saved.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './check.mjs';
import { MODEL, SCHEMA, SYSTEM, retryNote, userMessage } from './prompt.mjs';
import { askLive, liveIsOn, readInput } from './question.mjs';
import { normalise } from './words.mjs';

const FILE = fileURLToPath(new URL('./saved.json', import.meta.url));
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));

export function readCases(files) {
  return files.flatMap((f) => {
    const d = json(f);
    return Array.isArray(d) ? d : [{ id: basename(dirname(f)), ...d }];
  }).map((c) => ({
    id: c.id,
    ...readInput({ transcript: c.transcript, words: c.words.map((w) => ({ word: w.word, ...(w.before ?? w) })) }),
  }));
}

/** One text holding the production prompt and a few announcements, for use without a key. */
export function batchText(cases, retry = {}) {
  return `Below are a system prompt, a JSON schema, and ${cases.length} separate requests.
Answer each request on its own, exactly as if it were the only user message sent under that system prompt.
Each answer is one JSON object that fits the schema.

===== SYSTEM PROMPT =====
${SYSTEM}

===== JSON SCHEMA FOR EACH ANSWER =====
${JSON.stringify(SCHEMA)}

${cases.map((c) => `===== REQUEST ${c.id} =====\n${userMessage(c)}${retry[c.id] ? `\n[added to the system prompt for this request]${retryNote(retry[c.id])}` : ''}`).join('\n\n')}
`;
}

function save(entries) {
  const all = json(FILE);
  for (const { transcript, words, reply, from } of entries) {
    const key = normalise(transcript), lost = words.filter((w) => w.lost);
    const same = (e) => JSON.stringify(e.words) === JSON.stringify(lost);
    all[key] = [...(all[key] ?? []).filter((e) => !same(e)), { transcript, words: lost, model: MODEL, from, reply }];
  }
  writeFileSync(FILE, `${JSON.stringify(all, null, 1)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === 'prompt' && rest.length > 1) {
    const cases = readCases(rest.slice(1));
    writeFileSync(rest[0], batchText(cases));
    console.log(`${rest[0]}: ${cases.length} announcements. Raw replies go in one file: {"<request id>": {answer}, ...}`);
  } else if (mode === 'add' && rest.length > 1) {
    const raw = json(rest[0]), good = [];
    for (const c of readCases(rest.slice(1))) {
      if (!Object.hasOwn(raw, c.id)) continue;
      const p = check(raw[c.id], c.transcript, c.words);
      console.log(p.length ? `NOT SAVED ${c.id}: ${p.map((x) => `${x.code} ${x.detail}`).join('; ')}` : `saved ${c.id}`);
      if (!p.length) good.push({ ...c, reply: raw[c.id], from: basename(rest[0]) });
      else process.exitCode = 1;
    }
    save(good);
  } else if (mode === 'live' && rest.length) {
    if (!liveIsOn()) { console.error('No key in the environment, or QUESTION_MODE=saved.'); process.exit(1); }
    for (const c of readCases(rest)) {
      try { save([{ ...c, reply: (await askLive(c)).reply, from: 'api' }]); console.log(`saved ${c.id}`); }
      catch (e) { console.log(`NOT SAVED ${c.id}: ${e.code ?? e.name}`); process.exitCode = 1; }
    }
  } else { console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport')[0]); process.exitCode = 1; }
}
