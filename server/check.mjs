// Code checks on every reply, live or saved. The model writes; this decides
// whether the page may show it.
import { contains, isNumber, normalise, numbersIn, sameNumber, tokens } from './words.mjs';

// Ordinary words a sign may use even if the speaker did not say them.
// Any other word with a capital letter counts as a name and must have been said.
const SIGN_WORDS = new Set(`a after all an and any arrives arrive arrival at be before board boarding boards bring by call cancelled
change changed check closed closes collect come delayed departs departure depart do dont enter exit expect find follow for from get go here if in
is it keep last leave leaves leaving main move moved new next no not note now of on only open opens or please press return see stay stop take
the then this to today until urgent use wait walk warning was were when where will with you your`.split(/\s+/));

export const stem = (w) => w.replace(/(ing|ed|es|s|e)$/, '');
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
  for (const w of String(text).match(/\p{Lu}[\p{L}'’]*/gu) ?? []) {
    const [t] = tokens(w);
    if (!t || isFinite(t) || t === 'am' || t === 'pm') continue;
    if (!SIGN_WORDS.has(t) && !known.has(t) && !known.has(stem(t))) out.push(w);
  }
  return [...new Set(out)];
}

export const NEGATIVE = new Set('not no never dont cannot cant wont mustnt shouldnt isnt arent without neither nor nobody nothing'.split(' '));
// Ways of warning people off without a negative word, so "stay off the stairs" may become "no stairs".
export const WARNS_OFF = /\b(off|out of|avoid|clos(?:ed|es|ing)|shut|locked|cancelled|stop|only|clear of|away|banned|forbidden)\b/i;
export const FILLER = new Set('a an the to be is are was were of in on at for by with and or any your you this that it please do we our time allowed permitted already use'.split(' '));

const PEOPLE = new Set('you i we they passengers people customers anyone'.split(' '));
/** Is the negative at `i` an order, even after an "if"? "If the alarm sounds do not use the lifts" is; "if you do not have a ticket" is not. */
const isOrder = (t, i) => t[i] === 'mustnt' || t[i] === 'never' || (t[i] === 'dont' && !PEOPLE.has(t[i - 1])) ||
  (t[i] === 'not' && (t[i - 1] === 'must' || (t[i - 1] === 'do' && !PEOPLE.has(t[i - 2]))));

/** Clauses that say no, as the words that follow the negative. "If you are not..." is a condition and is skipped. */
export function negatives(text) {
  const out = [];
  for (const clause of String(text).split(/[.;:!?,]|\b(?:and|but|so|because)\b/i)) {
    const t = tokens(clause);
    const i = t.findIndex((w, k) => NEGATIVE.has(w) && (isOrder(t, k) || !t.slice(0, k).some((x) => ['if', 'unless', 'when', 'whether'].includes(x))));
    if (i < 0) continue;
    const plain = (list) => list.filter((w) => !FILLER.has(w) && !NEGATIVE.has(w)).map(stem);
    // "Smoking is not allowed": what is refused comes first
    const refused = ['allowed', 'permitted'].includes(t[i + 1]) || !plain(t.slice(i + 1)).length;
    const words = plain(refused ? [...t.slice(0, i), ...t.slice(i + 1)] : t.slice(i + 1));
    if (words.length) out.push({ clause: clause.trim(), words });
  }
  return out;
}

/** A "do not" that was said must stay a "do not" on the sign, about the same thing. */
export function lostNegatives(sign, transcript) {
  const kept = negatives(sign);
  return negatives(transcript).filter((n) => !kept.some((k) => k.words.some((w) => n.words.includes(w)))).map((n) => n.clause);
}

/** Numbers the speech model lost that the sign leaves out. "one" is skipped: it is often not a number. */
export function lostNumbers(sign, transcript, words) {
  const gone = words.filter((w) => w.lost).map((w) => w.word.toLowerCase().replace(/[^a-z0-9:.]|[.:]$/g, ''));
  return numbersIn(transcript).filter((n) => !/^one$/i.test(n) && n.toLowerCase().split(/[ -]/).some((x) => gone.includes(x)))
    .filter((n) => !contains(sign, n) && !numbersIn(sign).some((s) => sameNumber(s, n)));
}

const PLAIN = new Set('please thank thanks attention ladies gentlemen will now also than usual have has been was were would like should must may can they them their there these those from into onto when then and all any'.split(' '));

/** Lost words with something in them: numbers, and words that are not small talk or grammar. */
const lostContent = (words) => words.filter((w) => w.lost).flatMap((w) => tokens(w.word))
  .filter((t) => /^\d+$/.test(t) || (t.length > 2 && !FILLER.has(t) && !PLAIN.has(t)));

/**
 * If any choice rests on a lost word, the answer has to as well. Otherwise the answer is
 * something that came through, and the question can be answered without missing anything.
 */
export function answerCameThrough({ choices, answer, about }, transcript, words) {
  const gone = new Set(lostContent(words).map(stem));
  const rests = (s) => spoken(transcript, s).some((t) => gone.has(stem(t)));
  return !rests(answer) && (rests(about ?? '') || choices.some(rests));
}

/**
 * Words of the answer that came through and that no other choice has. If "jackets" was heard
 * and only one choice says "jackets", missing "life" does not matter. Applies when the answer
 * rests on a lost word; with nothing important lost, every answer came through.
 */
export function answerGivenAway({ choices, answer }, transcript, words) {
  const count = (list) => { const m = new Map(); for (const t of list) m.set(stem(t), (m.get(stem(t)) ?? 0) + 1); return m; };
  const gone = count(words.filter((w) => w.lost).flatMap((w) => tokens(w.word))), all = count(tokens(transcript));
  const said = spoken(transcript, answer).filter((t) => (t.length > 2 || isNumber(t)) && !FILLER.has(t) && !PLAIN.has(t));
  const through = said.filter((t) => (all.get(stem(t)) ?? 0) > (gone.get(stem(t)) ?? 0));
  if (through.length === said.length) return [];
  const others = new Set(choices.filter((c) => c !== answer).flatMap((c) => [...tokens(c), ...spoken(transcript, c)]).map(stem));
  return through.filter((t) => !others.has(stem(t)));
}

/** The words that were said for a phrase, so "10:45" gives "quarter to eleven". */
export function spoken(transcript, phrase) {
  const w = transcript.split(/\s+/);
  for (let len = 1; len <= w.length; len++) for (let i = 0; i + len <= w.length; i++)
    if (contains(w.slice(i, i + len).join(' '), phrase)) return w.slice(i, i + len).flatMap((x) => tokens(x));
  return [];
}

export const SIGN_MAX_WORDS = 18; // the prompt asks for about 12
export const countWords = (s) => s.trim().split(/\s+/).length;

const LIMITS = { question: 140, answer: 60, sign: 140 };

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

  const { question, choices, answer, sign } = reply;
  if (choices.length < 2 || choices.length > 4) p.push(bad('choices-count', String(choices.length)));
  if (new Set(choices.map(normalise)).size !== choices.length) p.push(bad('choices-repeat'));
  if (!choices.includes(answer)) p.push(bad('answer-not-a-choice', answer));
  if (!contains(transcript, answer)) p.push(bad('answer-not-said', answer));
  if (answerCameThrough(reply, transcript, words)) p.push(bad('answer-came-through', answer));
  for (const w of answerGivenAway(reply, transcript, words)) p.push(bad('answer-given-away', w));
  if (contains(question, answer)) p.push(bad('question-gives-answer', answer));
  for (const f of unsupported(sign, transcript)) p.push(bad('sign-not-said', f));
  for (const n of lostNegatives(sign, transcript)) p.push(bad('sign-lost-negative', n));
  if (negatives(sign).length && !negatives(transcript).length && !WARNS_OFF.test(transcript)) p.push(bad('sign-new-negative'));
  for (const n of lostNumbers(sign, transcript, words)) p.push(bad('sign-lost-number', n));
  if (countWords(sign) > SIGN_MAX_WORDS) p.push(bad('sign-too-long', String(countWords(sign))));
  if (!contains(sign, answer)) p.push(bad('sign-lacks-answer', answer));
  // The question may only use numbers that were said, heard or offered.
  const known = [transcript, ...choices, ...words.map((w) => w.heardAs ?? '')];
  for (const n of numbersIn(question)) if (!/^(one|first)$/i.test(n) && !known.some((t) => contains(t, n))) p.push(bad('question-new-number', n));
  return p;
}
