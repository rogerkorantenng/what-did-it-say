// node evidence/question/sign-score.mjs cases-fresh.json raw/v3-fresh-1.json ...
import { readFileSync } from 'node:fs';
import { check, countWords } from '../../server/check.mjs';
import { contains, numbersIn, sameNumber, tokens } from '../../server/words.mjs';
const load = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const [cases, ...raws] = process.argv.slice(2);
const raw = Object.assign({}, ...raws.map(load));
const stem = (w) => w.replace(/(ing|ed|es|s|e)$/, '');
const NO = ['no', 'not', 'never', 'dont'];
function carries(sign, key, transcript) {
  if (contains(sign, key)) return true;
  const t = tokens(sign), k = tokens(key)[0];
  if (t.map(stem).includes(stem(k)) || (NO.includes(k) && t.some((w) => NO.includes(w)))) return true;
  // the key is part of a number or time that the sign writes another way
  return numbersIn(transcript).some((n) => n.toLowerCase().split(/[ -]/).includes(key.toLowerCase()) && numbersIn(sign).some((s) => sameNumber(s, n)));
}
let all = 0, full = 0, facts = 0, dropped = 0, clean = 0, signWords = 0, textWords = 0;
for (const c of load(cases)) {
  const r = raw[c.id];
  if (!r?.ask) { console.log(`${c.id} ${r ? 'NO QUESTION' : 'NO REPLY'}`); continue; }
  const miss = c.keys.filter((k) => !carries(r.sign, k, c.transcript)), p = check(r, c.transcript, c.words);
  all++; full += !miss.length; facts += c.keys.length; dropped += miss.length; clean += !p.length;
  signWords += countWords(r.sign); textWords += countWords(c.transcript);
  console.log(`${c.id} ${countWords(r.sign)}/${countWords(c.transcript)} words${miss.length ? `  DROPPED: ${miss.join(', ')}` : ''}${p.length ? `  CHECKS: ${p.map((x) => `${x.code}(${x.detail})`).join(' ')}` : ''}\n   ${r.sign}`);
}
console.log({ signs: all, carryEveryFact: full, facts, dropped, codeChecksPass: clean, wordsPerSign: +(signWords / all).toFixed(1), wordsPerTranscript: +(textWords / all).toFixed(1) });
