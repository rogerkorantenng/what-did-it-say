// Which numbers and "do not"s of an announcement are missing from a sign, whoever wrote the sign
// and whether or not the words were lost in the listening. Plain text in, plain text out.
// The rules for what counts as the same are the ones the server uses on Claude's replies.
import { lostNegatives } from '../server/check.mjs';
import { numbersIn, sameNumber, tokens } from '../server/words.mjs';

const TIME_BEFORE = /\b(?:at|until|till|by|after|before|since|between|from|to|past)\s+$/i, TIME_AFTER = /^\s*(?:o['’]?clock|[ap]\.?m\b)/i;
const LABEL = /\b(?:platforms?|tracks?|gates?|decks?|doors?|lanes?|coach|carriage|cars?|levels?|floors?|numbers?|zones?|lines?|exits?|terminals?|piers?|bays?|rooms?|rows?|seats?|stops?|bus|route|flight|train|berth|quay|lift|section|at|until|till|by|after|before|past|and|or)\s+$/i;
// "any one time", "one of the crew", "not already in one": the word, not the number.
const JUST_A_WORD = /\b(?:any|no|every|each|this|that|the|which|another)\s+$/i;

/** The numbers and times in a text, each with whether it is an hour on its own. */
function numbers(text) {
  const s = String(text).replace(/(\d),(?=\d{3}\b)/g, '$1'), out = [];
  const found = numbersIn(s.replace(/\b(?:noon|midday|midnight)\b/gi, (w) => ' '.repeat(w.length))).map((said) => ({ said }));
  let from = 0;
  for (const n of found) { n.at = s.indexOf(n.said, from); from = n.at + n.said.length; }
  for (const m of s.matchAll(/\b(?:noon|midday|midnight)\b/gi)) found.push({ said: m[0], at: m.index });
  for (const { said, at } of found.sort((a, b) => a.at - b.at)) {
    const before = s.slice(0, at), after = s.slice(at + said.length);
    if (/^one$/i.test(said) && (JUST_A_WORD.test(before) || /^\s+(?:of|another)\b/i.test(after) || (/^\s*(?:[.,;:!?]|$)/.test(after) && !LABEL.test(before)))) continue;
    out.push({ said, hour: TIME_BEFORE.test(before) || TIME_AFTER.test(after) });
  }
  return out;
}

const run = (s) => tokens(s).join('');
function same(a, b) {
  if (/midnight/i.test(a.said) !== /midnight/i.test(b.said) && /noon|midday/i.test(a.said + b.said)) return false;
  if (sameNumber(a.said, b.said)) return true;
  // "at ten" and "10:00", but not "platform ten" and "10:00"
  const o = (n) => (n.hour ? `at ${n.said}` : n.said), full = (n) => /[:.]00$/.test(n.said);
  if ((full(a) && b.hour) || (full(b) && a.hour)) return sameNumber(`at ${a.said}`, `at ${b.said}`) || sameNumber(o(a), o(b));
  // "one sixty four" and "164"
  const digits = (n) => !/[:.]|\boh\b/i.test(n.said) && /^\d+$/.test(run(n.said));
  return digits(a) && digits(b) && run(a.said) === run(b.said);
}

/**
 * numbers: said in the announcement and not on the sign, as said.
 * negatives: clauses with a "do not", "no", "never" and so on that the sign does not keep, as said.
 * added: numbers on the sign that the announcement never said.
 * Conditions such as "if you are not seated" are not counted as negatives.
 */
export function missingFromSign(transcript, sign) {
  const said = numbers(transcript ?? ''), on = numbers(sign ?? '');
  const without = (list, others) => [...new Set(list.filter((n) => !others.some((o) => same(n, o))).map((n) => n.said))];
  return { numbers: without(said, on), negatives: [...new Set(lostNegatives(sign ?? '', transcript ?? ''))], added: without(on, said) };
}
