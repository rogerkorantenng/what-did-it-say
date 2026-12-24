// Which numbers and "do not"s of an announcement are missing from a sign, whoever wrote the sign
// and whether or not the words were lost in the listening. Plain text in, plain text out.
// The rules for what counts as the same are the ones the server uses on Claude's replies.
import { FILLER, NEGATIVE, WARNS_OFF, lostNegatives, negatives, stem } from '../server/check.mjs';
import { isNumber, numbersIn, sameNumber, tokens } from '../server/words.mjs';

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
  for (const { said, at } of found.flatMap(ends).sort((a, b) => a.at - b.at)) {
    const before = s.slice(0, at), after = s.slice(at + said.length);
    if (/^one$/i.test(said) && (JUST_A_WORD.test(before) || /^\s+(?:of|another)\b/i.test(after) || (/^\s*(?:[.,;:!?]|$)/.test(after) && !LABEL.test(before)))) continue;
    out.push({ said, hour: TIME_BEFORE.test(before) || TIME_AFTER.test(after) });
  }
  return out;
}

// "forty to sixty" is two numbers; "ten to six" can be a time.
function ends(n) {
  const m = /^(.+?)( to )(.+)$/i.exec(n.said), last = m && tokens(m[3]);
  return m && last.length === 1 && isNumber(last[0]) && +last[0] > 12 ? [{ said: m[1], at: n.at }, { said: m[3], at: n.at + m[1].length + m[2].length }] : [n];
}
/** "ten to twelve" said, "10-12" written: both ends are there, so it is the same range. */
const range = (n) => { const m = /^(.+?) to (.+)$/i.exec(n.said); return m && !/^(half|quarter)$/i.test(m[1]) ? [m[1], m[2]] : null; };
const isRange = (n, others) => { const r = range(n); return !!r && r.every((x) => others.some((o) => sameNumber(x, o.said))); };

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

// Verbs that can stand for the one that was said: "do not take the lifts" for "do not use the lifts".
const PLAIN_VERB = new Set('use go take bring put keep left leave abandon stay stand sit walk run move enter exit board open cross pass touch allow permit block remove step get try'.split(' ').map(stem));
// Everyday names for one thing.
const ALIKE = new Map([['belongings', 'bag bags luggage baggage items things'], ['lift', 'elevator elevators'], ['stairs', 'stair stairway stairways staircase staircases']].flatMap(([to, from]) => from.split(' ').map((w) => [w, to])));
const plainWord = (w) => stem(ALIKE.get(w) ?? w);
/**
 * Clauses of the sign that say no where the announcement does not. "Do not leave" is a fair way to put "at no time are you
 * allowed to leave", so a clause passes when the announcement says no about the same thing. "Do not worry about leaving" is not that.
 */
function addedNegatives(sign, transcript) {
  const plain = (s) => tokens(s).filter((w) => !FILLER.has(w) && !NEGATIVE.has(w)).map(plainWord), all = new Set(tokens(transcript).map(plainWord));
  const refusals = String(transcript).split(/[.;:!?,]|\b(?:and|but|so|because)\b/i).filter((c) => WARNS_OFF.test(c) || tokens(c).some((w) => NEGATIVE.has(w)));
  const no = new Set(refusals.flatMap(plain)), off = refusals.filter((c) => !tokens(c).some((w) => NEGATIVE.has(w))).map((c) => WARNS_OFF.exec(c)[0].toLowerCase());
  return negatives(sign).filter(({ clause }) => {
    const shared = new Set(plain(clause).filter((w) => no.has(w))).size;
    if (!shared) return true;
    const t = tokens(clause), i = t.findIndex((w) => NEGATIVE.has(w)), next = t.slice(i + 1).find((w) => !FILLER.has(w)), verb = next && plainWord(next);
    if (off.some((w) => clause.toLowerCase().includes(w))) return true; // "do not stay off", when "stay off" was said
    if (t[i] === 'no' && verb && !all.has(verb) && !PLAIN_VERB.has(verb) && shared < 2) return true; // "no smoking on the ferry", when only the ferry was mentioned
    return /^(not|dont|never|cannot|cant|wont|mustnt|shouldnt)$/.test(t[i]) && !!verb && !all.has(verb) && !PLAIN_VERB.has(verb);
  }).map((n) => n.clause);
}

const LEAD = /\b(?:(?:do|does|did|is|are|be|must|should|may|can|will|would)\s+)?(?:not|no|never|cannot|without|neither|nor|nobody|nothing|\p{L}+n['’]t)\b/giu;
/** The few words of a clause that say no: "At no time", "do not use the lifts", "no smoking". The whole clause, if the sign has those words for something else. */
export function refusal(clause, sign = '') {
  const set = /\b(?:at no time|under no circumstances|on no account|in no case)\b/i.exec(clause), all = [...clause.matchAll(LEAD)];
  const lead = all.find((m) => !/\b(?:if|unless|when|whether)\b/i.test(clause.slice(0, m.index))) ?? all.at(-1);
  let words = set?.[0];
  if (!words && lead) {
    const end = lead.index + lead[0].length, rest = clause.slice(end).match(/\s+\S+/g) ?? [], n = rest.findIndex((w) => !tokens(w).every((t) => FILLER.has(t)));
    words = /\b(?:not|n['’]t)$/i.test(lead[0]) && /^\s+(?:allowed|permitted)\b/i.test(clause.slice(end)) ? clause.slice(lead.index, end) + rest[0] : clause.slice(lead.index, end) + rest.slice(0, n < 0 ? rest.length : n + 1).join('');
  }
  const flat = (s) => ` ${tokens(s).join(' ')} `;
  return words && !flat(sign).includes(flat(words)) ? words : clause;
}

/**
 * numbers: said in the announcement and not on the sign, as said.
 * negatives: clauses with a "do not", "no", "never" and so on that the sign does not keep, as said.
 * added: numbers on the sign that the announcement never said.
 * refused: clauses with a "do not", "no" and so on that only the sign has.
 * Conditions such as "if you are not seated" are not counted as negatives.
 */
export function missingFromSign(transcript, sign) {
  const said = numbers(transcript ?? ''), on = numbers(sign ?? '');
  const without = (list, others) => [...new Set(list.filter((n) => !others.some((o) => same(n, o)) && !isRange(n, others) && !others.some((o) => range(o)?.some((x) => sameNumber(x, n.said)) && isRange(o, list))).map((n) => n.said))];
  return { numbers: without(said, on), negatives: [...new Set(lostNegatives(sign ?? '', transcript ?? ''))], added: without(on, said), refused: [...new Set(addedNegatives(sign ?? '', transcript ?? ''))] };
}
