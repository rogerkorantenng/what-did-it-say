// Code checks on every reply, live or saved. The model writes; this decides
// whether the page may show it.
import { contains, normalise, numbersIn, tokens } from './words.mjs';

// Ordinary words a sign may start with even if the speaker did not say them.
// Anything else with a capital letter counts as a name and must have been said.
const SIGN_WORDS = new Set(`a after all an and any arrives arrive arrival at be before board boarding boards bring by call cancelled
change changed check closed closes collect come delayed departs departure depart do dont enter exit expect find follow for from get go here if in
is it keep last leave leaves leaving main move moved new next no not note now of on only open opens or please press return see stay stop take
the then this to today until urgent use wait walk warning was were when where will with you your`.split(/\s+/));

const stem = (w) => w.replace(/(ing|ed|es|s|e)$/, '');
const said = (text) => new Set(tokens(text).flatMap((t) => [t, stem(t)]));

function halfOfDay(text) {
  const t = new Set(tokens(text)), s = new Set();
  if (t.has('am') || t.has('morning')) s.add('am');
  if (['pm', 'afternoon', 'evening', 'tonight', 'night'].some((w) => t.has(w))) s.add('pm');
  return s;
}

/** Facts written in `text` that the announcement does not contain. */
export function unsupported(text, transcript) {
  const out = numbersIn(text).filter((n) => !contains(transcript, n));
  const day = halfOfDay(transcript), known = said(transcript);
  for (const h of ['am', 'pm']) if (tokens(text).includes(h) && !day.has(h)) out.push(h);
  for (const w of String(text).match(/[A-Z][A-Za-z'’]*/g) ?? []) {
    const [t] = tokens(w);
    if (!t || /^\d/.test(t) || t === 'am' || t === 'pm') continue;
    if (!SIGN_WORDS.has(t) && !known.has(t) && !known.has(stem(t))) out.push(w);
  }
  return [...new Set(out)];
}

const LIMITS = { question: 140, answer: 48, ifMissed: 220, sign: 140 };

/** Returns a list of {code, detail}. Empty means the reply may be shown. */
export function check(reply, transcript, words = []) {
  const bad = (code, detail = '') => ({ code, detail });
  if (!reply || typeof reply !== 'object' || typeof reply.ask !== 'boolean') return [bad('shape')];
  if (!reply.ask) return [];
  const p = [];
  for (const [k, max] of Object.entries(LIMITS)) {
    if (typeof reply[k] !== 'string' || !reply[k].trim()) p.push(bad('missing', k));
    else if (reply[k].length > max) p.push(bad('too-long', k));
  }
  if (!Array.isArray(reply.choices) || reply.choices.some((c) => typeof c !== 'string' || !c.trim() || c.length > LIMITS.answer)) p.push(bad('choices-shape'));
  if (p.length) return p;

  const { question, choices, answer, ifMissed, sign } = reply;
  if (choices.length < 2 || choices.length > 4) p.push(bad('choices-count', String(choices.length)));
  if (new Set(choices.map(normalise)).size !== choices.length) p.push(bad('choices-repeat'));
  if (!choices.includes(answer)) p.push(bad('answer-not-a-choice', answer));
  if (!contains(transcript, answer)) p.push(bad('answer-not-said', answer));
  if (contains(question, answer)) p.push(bad('question-gives-answer', answer));
  for (const f of unsupported(sign, transcript)) p.push(bad('sign-not-said', f));
  if (!contains(sign, answer)) p.push(bad('sign-lacks-answer', answer));
  // The question and the consequence may only use numbers that were said, heard or offered.
  const known = [transcript, ...choices, ...words.map((w) => w.heardAs ?? '')];
  for (const [k, v] of Object.entries({ question, ifMissed }))
    for (const n of numbersIn(v)) if (!/^(one|first)$/i.test(n) && !known.some((t) => contains(t, n))) p.push(bad(`${k}-new-number`, n));
  return p;
}
