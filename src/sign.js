// Which numbers and "do not"s of an announcement are missing from a sign, whoever wrote the sign
// and whether or not the words were lost in the listening. Plain text in, plain text out.
// The rules for what counts as the same are the ones the server uses on Claude's replies.
import { FILLER, NEGATIVE, WARNS_OFF, negatives, stem } from '../server/check.mjs';
import { isNumber, numbersIn, sameNumber, tokens } from '../server/words.mjs';
import { sameByOpposite, turnedRound } from './opposites.js';

const TIME_BEFORE = /\b(?:at|until|till|by|after|before|since|between|from|to|past)\s+$/i, TIME_AFTER = /^\s*(?:o['’]?clock|[ap]\.?m\b)/i;
const LABEL = /\b(?:platforms?|tracks?|gates?|decks?|doors?|lanes?|coach|carriage|cars?|levels?|floors?|numbers?|zones?|lines?|exits?|terminals?|piers?|bays?|rooms?|rows?|seats?|stops?|bus|route|flight|train|berth|quay|lift|section|at|until|till|by|after|before|past|and|or)\s+$/i;
// "any one time", "one of the crew", "not already in one": the word, not the number.
const JUST_A_WORD = /\b(?:any|no|every|each|this|that|the|which|another)\s+$/i;

// Which half of the day, from the words beside a time.
const HALF_AFTER = /^\s*(?:o['’]?clock\s*)?(?:([ap])\.?\s?m\b|(?:in the|this)\s+(morning|afternoon|evening)\b|at\s+(night)\b|(tonight)\b)/i, HALF_BEFORE = /\b(tonight|this (?:morning|afternoon|evening))(?:,)?\s+at\s+$/i;
/** What a number is the number of: a gate, a deck, a time. Names for one thing count as one. Null when the text does not say. */
const KIND = [['platform', 'platforms? tracks?'], ['gate', 'gates?'], ['deck', 'decks? levels? floors?'], ['door', 'doors?'], ['car', 'coach carriage cars?'], ['zone', 'zones?'], ['exit', 'exits?'], ['terminal', 'terminals?'], ['pier', 'piers? quay berth'], ['bay', 'bays?'], ['room', 'rooms?'], ['row', 'rows?'], ['seat', 'seats?'], ['bus', 'bus route'], ['flight', 'flight']]
  .map(([kind, words]) => [kind, new RegExp(`\\b(?:${words.split(' ').join('|')})\\s+(?:number\\s+)?$`, 'i')]);
const TIME_LABEL = /\b(?:at|until|till|by|after|before)\s+$/i;

/** The numbers and times in a text, each with whether it is an hour on its own, the half of the day and what it numbers. */
function numbers(text) {
  const s = String(text).replace(/(\d),(?=\d{3}\b)/g, '$1'), out = [];
  const found = numbersIn(s.replace(/\b(?:noon|midday|midnight)\b/gi, (w) => ' '.repeat(w.length))).map((said) => ({ said }));
  let from = 0;
  for (const n of found) { n.at = s.indexOf(n.said, from); from = n.at + n.said.length; }
  for (const m of s.matchAll(/\b(?:noon|midday|midnight)\b/gi)) found.push({ said: m[0], at: m.index });
  for (const { said, at } of found.flatMap(ends).sort((a, b) => a.at - b.at)) {
    const before = s.slice(0, at), after = s.slice(at + said.length);
    if (/^one$/i.test(said) && (JUST_A_WORD.test(before) || /^\s+(?:of|another)\b/i.test(after) || (/^\s*(?:[.,;:!?]|$)/.test(after) && !LABEL.test(before)))) continue;
    if (/^first$/i.test(said) && /^\s*(?:[.,;:!?]|$|then\b)/i.test(after)) continue; // "shower first, then swim"
    const h = HALF_AFTER.exec(after) ?? HALF_BEFORE.exec(before), word = h && h.slice(1).find(Boolean).toLowerCase(), n = { hour: TIME_BEFORE.test(before) || TIME_AFTER.test(after) || (!!h && /in the|at/i.test(h[0])) };
    n.said = n.raw = said; n.clock = clock(n, word); n.at = at; n.half = n.clock?.half ?? null;
    const label = KIND.find(([, re]) => re.test(before)), lead = label ? label[1].exec(before)[0] : TIME_LABEL.exec(before)?.[0] ?? '';
    n.kind = label ? label[0] : lead || (n.clock && (/[:.]|past/i.test(said) || h)) ? 'time' : null; n.phrase = lead + said;
    if (h && h.index === 0 && n.clock) n.said += after.slice(0, h[0].length);
    out.push(n);
  }
  return out;
}

/** A time as {h: 1 to 12, m, half}, or null. "18:30", "1830", "half past six" and "six thirty" all are; "2" is only where the text makes it an hour. */
function clock({ said, hour }, word) {
  let h, m = 0, x;
  if (/^(noon|midday)$/i.test(said)) return { h: 12, m: 0, half: 'pm' };
  if (/^midnight$/i.test(said)) return { h: 12, m: 0, half: 'am' };
  if ((x = /^(\d{1,2})[:.](\d{2})$/.exec(said)) || (x = /^(\d\d)(\d\d)$/.exec(said))) [h, m] = [+x[1], +x[2]];
  else if ((x = /^(.+) (past|to) (.+)$/i.exec(said))) {
    const [a, b] = [x[1], x[3]].map((s) => (/^half$/i.test(s) ? 30 : /^quarter$/i.test(s) ? 15 : tokens(s).length === 1 ? +tokens(s)[0] : NaN));
    if (!(a < 60 && b >= 1 && b <= 12)) return null;
    [h, m] = /past/i.test(x[2]) ? [b, a] : [b === 1 ? 12 : b - 1, 60 - a];
  } else {
    const t = tokens(said); if (!t.every(isNumber) || t.length > 2 || (t.length === 1 && !hour)) return null;
    [h, m] = [+t[0], +(t[1] ?? 0)]; if (h > 12) return null;
  }
  if (h > 24 || m > 59) return null;
  // "Twelve" goes with either half in everyday speech, and "at night" covers both sides of it.
  const half = h > 12 && h < 24 ? 'pm' : h === 0 || h === 24 ? 'am' : h === 12 || !word || (/night$/.test(word) && h < 6) ? null : /^a$|morning/.test(word) ? 'am' : 'pm';
  return { h: h % 12 || 12, m, half };
}

// "forty to sixty" is two numbers; "ten to six" can be a time.
function ends(n) {
  const m = /^(.+?)( to )(.+)$/i.exec(n.said), last = m && tokens(m[3]);
  return m && last.length === 1 && isNumber(last[0]) && +last[0] > 12 ? [{ said: m[1], at: n.at }, { said: m[3], at: n.at + m[1].length + m[2].length }] : [n];
}
/** "ten to twelve" said, "10-12" written: both ends are there, so it is the same range. */
const range = (n) => { const m = /^(.+?) to (.+)$/i.exec(n.raw); return m && !/^(half|quarter)$/i.test(m[1]) ? [m[1], m[2]] : null; };
const isRange = (n, others) => { const r = range(n); return !!r && r.every((x) => others.some((o) => sameNumber(x, o.raw))); };

const run = (s) => tokens(s).join('');
function same(a, b) {
  if (/midnight/i.test(a.said) !== /midnight/i.test(b.said) && /noon|midday/i.test(a.said + b.said)) return false;
  if (a.clock && b.clock) {
    if (a.half && b.half && a.half !== b.half && a.clock.h === b.clock.h && a.clock.m === b.clock.m) return false; // half past six in the evening is not 6:30 am
    // Two bare numbers are compared below; here at least one is written as a time.
    if (a.clock.h === b.clock.h && a.clock.m === b.clock.m && (a.half || b.half || /[:.]|past| to /i.test(a.said + b.said))) return true;
  }
  if (sameNumber(a.raw, b.raw)) return true;
  // "at ten" and "10:00", but not "platform ten" and "10:00"
  const o = (n) => (n.hour ? `at ${n.raw}` : n.raw), full = (n) => /[:.]00$/.test(n.raw);
  if ((full(a) && b.hour) || (full(b) && a.hour)) return sameNumber(`at ${a.raw}`, `at ${b.raw}`) || sameNumber(o(a), o(b));
  // "one sixty four" and "164"
  const digits = (n) => !/[:.]|\boh\b/i.test(n.raw) && /^\d+$/.test(run(n.raw));
  return digits(a) && digits(b) && run(a.raw) === run(b.raw);
}

// Verbs that can stand for the one that was said: "do not take the lifts" for "do not use the lifts".
const PLAIN_VERB = new Set('use go take bring put keep left leave abandon stay stand sit walk run move enter exit board open cross pass touch allow permit block remove step get try'.split(' ').map(stem));
// Everyday names for one thing, by stem.
const ALIKE = new Map([['belongings', 'bag bags luggage baggage items things possessions property'], ['lift', 'elevator elevators'], ['stairs', 'stair stairway stairways staircase staircases stairwell stairwells steps'], ['bicycles', 'bike bikes cycles'], ['aircraft', 'plane airplane aeroplane'], ['ferry', 'boat ship vessel'], ['smoking', 'cigarettes']].flatMap(([to, from]) => from.split(' ').map((w) => [stem(w), stem(to)])));
export const alike = (w) => ALIKE.get(w) ?? w;
const plainWord = (w) => alike(stem(w));
const meat = (s) => tokens(s).filter((w) => !FILLER.has(w) && !NEGATIVE.has(w)).map(plainWord);
export const clauses = (s) => String(s ?? '').split(/[.;:!?,]|\b(?:and|but|so|because)\b/i);
export const saysNo = (c) => tokens(c).some((w) => NEGATIVE.has(w));
// Ways a sign can refuse something without "not" or "no".
const REFUSES = /\b(?:avoid|(?:stay|keep) (?:off|out of|away from|clear of)|prohibited|forbidden|banned|off limits|smoke-free|closed|shut|broken|unavailable|no (?:entry|access)|out of (?:use|order|service|bounds))\b/i;
// "This includes vape devices" carries on the "no" before it.
const refusedClauses = (transcript) => clauses(transcript).filter((c, i, l) => saysNo(c) || (/^\s*(?:this|that|which)?\s*includ(?:es|ing)\b/i.test(c) && l.slice(0, i).some(saysNo)) || (l[i - 1] && i > 1 && /includ(?:es|ing)\b/i.test(l[i - 1]) && l.slice(0, i).some(saysNo)));
const CONDITION = /\b(?:if|when|once|after|unless|until|before|then)\b/i;

/** An order said the other way round: "remain seated" and "do not stand up". said: in the announcement; other: the opposite, which is fair with a "not" and wrong without. */
const OPPOSITE = [
  [/\b(?:seated|sit)\b/i, /\b(?:stand|standing|get|rise)(?:\s+up)?\b|\bleave (?:your|the) seats?\b|\b(?:unfasten|(?:move|walk) (?:around|about))\b/i, /\b(?:stand up|get up|leave your seats?)\b/i],
  [/\bhold\b/i, /\blet go\b|\brelease\b/i, /\blet go\b|\brelease\b/i],
  [/\b(?:await|wait)\b/i, /\b(?:leave|go|move|act)\b.*\buntil\b/i, /(?!)/],
  [/\bcalm\b/i, /\b(?:panic|rush|run)\b/i, /\bpanic\b/i],
];
const opposite = (clause, transcript) => OPPOSITE.some(([said, other]) => other.test(clause) && clauses(transcript).some((c) => said.test(c) && !saysNo(c)));

/** "Wait until the light goes out" for "do not cross before the light goes out". */
const waits = (c, clause) => /\bwait\b.*\b(?:until|for)\b/i.test(c) && /\b(?:before|until)\b/i.test(clause) && meat(c.replace(/.*\b(?:until|for)\b/i, '')).some((w) => meat(clause.replace(/.*\b(?:before|until)\b/i, '')).includes(w));
/** "Lifts: do not enter", as ["Lifts", "do not enter"]. */
const labelled = (sign) => [...String(sign).matchAll(/(?:^|[.;!?]\s*)([^.;:!?,]{2,30}):\s*((?:do not|don['’]t|never|no)\b[^.;:!?,]*)/gi)].map((m) => [m[1], m[2].trim()]);

/** A "do not" that was said has to stay on the sign, about the same thing, in whatever words. */
function lost(sign, transcript) {
  const kept = [...negatives(sign).map((n) => n.words.map(alike)), ...clauses(sign).filter((c) => REFUSES.test(c)).map(meat)];
  // "Keep your bags with you" is a full way to say "do not leave them".
  for (const c of clauses(sign)) if (!saysNo(c) && /\b(?:keep|take|carry|hold|stay|remain)\b.*\bwith you\b/i.test(c)) kept.push(meat(c).filter((w) => !/^(?:keep|tak|stay|remain)$/.test(w)));
  // "Lifts must not be used", "smoking and vaping are not permitted": what is refused comes first.
  for (const c of String(sign).split(/[.;:!?]/)) { const m = /^(.*?)\b(?:(?:must|should|may|can) ?not be|cannot be|(?:is|are) not (?:allowed|permitted|to be))\b/i.exec(c); if (m && tokens(m[1]).length <= 6 && !saysNo(m[1])) kept.push(meat(m[1])); }
  // "Lifts: do not enter"
  for (const [label] of labelled(sign)) kept.push(meat(label));
  // "The rear doors will not open": what it is about comes first here too.
  const about = (n) => { const m = /^(.*?)\b(?:will|does|is|are|can) ?not\b/i.exec(n.clause); return m && !/\b(?:you|we|if)\b/i.test(m[1]) ? [...n.words, ...meat(m[1])] : n.words; };
  const upTo = clauses(sign).filter((c) => /\b(?:only|up to|at most|max(?:imum)?|limit)\b/i.test(c)).map(meat); // "only two" for "no more than two"
  return negatives(transcript).filter((n) => !(/\b(?:no|not) more than\b/i.test(n.clause) ? [...kept, ...upTo] : kept).some((k) => k.some((w) => about(n).map(alike).includes(w))) && !clauses(sign).concat(clauses(String(sign).replace(/:/g, ' '))).some((c) => sameByOpposite(c, n.clause) || waits(c, n.clause))).map((n) => n.clause);
}

const SKIP = new Set('ever even just simply then now yet personal 1 may must should'.split(' '));
/**
 * Clauses of the sign that say no where the announcement does not. "Do not leave" is a fair way to put "at no time are you
 * allowed to leave", so a clause passes when the announcement says no about the same thing. "Do not worry about leaving" is not that.
 */
function addedNegatives(sign, transcript) {
  const all = new Set(tokens(transcript).map(plainWord));
  const also = refusedClauses(transcript), refusals = clauses(transcript).filter((c) => WARNS_OFF.test(c) || also.includes(c));
  const no = new Set(refusals.flatMap(meat)), off = refusals.filter((c) => !saysNo(c) && WARNS_OFF.test(c)).map((c) => WARNS_OFF.exec(c)[0].toLowerCase());
  const bad = negatives(sign).filter(({ clause }) => {
    if (opposite(clause, transcript) || clauses(transcript).some((c) => sameByOpposite(clause, c))) return false;
    if (labelled(sign).some(([label, c]) => c === clause && meat(label).some((w) => no.has(w)))) return false;
    const t = tokens(clause), i = t.findIndex((w) => NEGATIVE.has(w)), next = t.slice(i + 1).find((w) => !FILLER.has(w) && !SKIP.has(w)), verb = next && plainWord(next);
    // "Do not ignore the wardens" for "obey the wardens"
    if (/^(ignore|disregard|forget)$/.test(next ?? '') && !all.has(verb)) return !meat(clause).filter((w) => w !== verb).every((w) => all.has(w));
    const shared = new Set(meat(clause).filter((w) => no.has(w))).size;
    if (!shared) return true;
    if (off.some((w) => clause.toLowerCase().includes(w))) return true; // "do not stay off", when "stay off" was said
    if (t[i] === 'no' && verb && !all.has(verb) && !PLAIN_VERB.has(verb) && shared < 2) return true; // "no smoking on the ferry", when only the ferry was mentioned
    return /^(not|dont|never|cannot|cant|wont|mustnt|shouldnt)$/.test(t[i]) && !!verb && !all.has(verb) && !PLAIN_VERB.has(verb);
  }).map((n) => n.clause);
  // "Avoid the stairs" or "stay away from the last carriage", when the announcement speaks of them but never warns people off them
  const away = /^\s*(?:please\s+)?(?:avoid|(?:stay|keep) (?:off|out of|away from))\b/i;
  for (const c of clauses(sign)) if (away.test(c)) { const thing = meat(c.replace(away, '')); if (thing.some((w) => all.has(w)) && !thing.some((w) => no.has(w))) bad.push(c.trim()); }
  return bad;
}

const FINE = /\b(?:is|are)\s+(?:now\s+|all\s+)?(?:fine|ok|okay|allowed|permitted|acceptable)\b/i;
const MAY = /\b(?:can|may|could)\s+(?:now\s+)?(?:be\s+)?(?:left|leave|used?|taken?|brought|bring|kept|keep|smoked?|ignored?)\b/i;
/** Words that let people off what they were told, where the announcement has nothing of the kind. */
function addedLeave(sign, transcript) {
  const out = [], said = (re) => re.test(transcript), refused = new Set(refusedClauses(transcript).flatMap(meat));
  const allowed = (re) => clauses(transcript).some((c) => re.test(c) && !saysNo(c));
  for (const c of clauses(sign)) {
    const no = saysNo(c), has = (re) => re.test(c), add = () => out.push(c.trim());
    if (!no && has(/\b(?:ignore|disregard)\b/i) && !said(/\b(?:ignore|disregard)\b/i)) add();
    else if (has(/\bexcept\b/i) && !said(/\b(?:except|only|unless|other than|apart from|but|if)\b/i)) add();
    else if (has(/\bunless\b/i) && !said(/\b(?:except|only|unless|other than|apart from|but|if|until|when)\b/i)) add();
    else if (no || CONDITION.test(c) && !/\buntil\b/i.test(c)) continue;
    else if (has(FINE) && !WARNS_OFF.test(c) && !/\d/.test(tokens(c).join(' ')) && !allowed(FINE)) add();
    else if (has(MAY) && !WARNS_OFF.test(c) && !allowed(MAY) && meat(c).some((w) => refused.has(w))) add();
    else if (OPPOSITE.some(([order, , wrong]) => has(wrong) && !said(wrong) && allowed(order))) add();
  }
  return out;
}

const AGAINST = /\b(?:closed|shut|cancelled|avoid|out of (?:use|order|service))\b/i;
/** Right numbers in the wrong place: "at 9 from pier 7" for "at 7 from pier 9", or the closed gates given as the open ones. */
function misplaced(said, on, sign, transcript) {
  const out = [];
  for (const n of on) {
    if (!n.kind || !said.some((o) => o.kind === n.kind) || said.some((o) => o.kind === n.kind && same(n, o))) continue;
    if (said.some((o) => o.kind && o.kind !== n.kind && tokens(o.raw).join() === tokens(n.raw).join())) out.push(n.phrase.trim());
  }
  // "Opens at 5 and closes at 9" for the other way about
  const event = (text, n) => /\b(open|clos|start|end|arriv|depart|leav)(?:e?s|ing)?(?:\s+at)?\s*$/i.exec(text.slice(0, n.at))?.[1].toLowerCase();
  const was = said.map((n) => [n, event(transcript, n)]), is = on.map((n) => [n, event(sign, n)]);
  const wrong = is.filter(([n, e]) => e && was.some(([o, f]) => f && f !== e && same(n, o)) && !was.some(([o, f]) => (!f || f === e) && same(n, o)) && was.some(([, f]) => f === e));
  out.push(...wrong.map(([n, e]) => sign.slice(sign.toLowerCase().lastIndexOf(e, n.at), n.at + n.raw.length)));
  const sides = (text, list) => { // each number once: in a clause that says no or closed, or in one that does not
    let at = 0; const parts = String(text).split(/([.;!?,](?=\s|$)|\b(?:and|but|so)\b)/i).map((c) => { const p = { c, from: at, to: at += c.length }; return p; });
    return list.map((n) => { const p = parts.find((x) => n.at >= x.from && n.at < x.to); return { n, no: !!p && (saysNo(p.c) || AGAINST.test(p.c)), clause: p?.c.trim() }; });
  };
  const A = sides(transcript, said), B = sides(sign, on), moved = (from) => B.filter((b) => b.no !== from && A.some((a) => a.no === from && same(a.n, b.n)) && !A.some((a) => a.no !== from && same(a.n, b.n)) && !B.some((x) => x.no === from && same(x.n, b.n)));
  const toYes = moved(true), toNo = moved(false);
  if (toYes.length && toNo.length) out.push(...[...toNo, ...toYes].map((x) => x.clause));
  return out;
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
 * refused: what only the sign says: a "do not" or "no", words that let people off ("ignore", "are fine", "unless"), and numbers moved to another place.
 * Conditions such as "if you are not seated" are not counted as negatives.
 */
export function missingFromSign(transcript, sign) {
  const said = numbers(transcript ?? ''), on = numbers(sign ?? '');
  // "Good morning. The 10:45 is late" is not about 22:45. Hours that a morning announcement may well mean for later in the day are left open.
  if (/\b(?:morning|breakfast|sunrise|dawn)\b|\d\s?a\.?m\b/i.test(transcript) && !/\b(?:afternoon|evening|tonight|night|dinner)\b|\d\s?p\.?m\b/i.test(transcript)) for (const n of said) if (n.clock && !n.half && n.clock.h >= 7 && n.clock.h <= 11) n.half = 'am';
  const without = (list, others) => [...new Set(list.filter((n) => !others.some((o) => same(n, o)) && !isRange(n, others) && !others.some((o) => range(o)?.some((x) => sameNumber(x, n.raw)) && isRange(o, list))).map((n) => n.said))];
  return { numbers: without(said, on), negatives: [...new Set(lost(sign ?? '', transcript ?? ''))], added: without(on, said), refused: [...new Set([...addedNegatives(sign ?? '', transcript ?? ''), ...addedLeave(sign ?? '', transcript ?? ''), ...misplaced(said, on, sign ?? '', transcript ?? ''), ...turnedRound(sign ?? '', transcript ?? '')])] };
}
