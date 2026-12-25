// Has a rewording kept every fact of an announcement? Plain code, used by the server on Claude's reply and by the page on
// every change the visitor makes. It gives a list of reasons to refuse, each in words a person can act on. Empty: nothing found.
import { FILLER, NEGATIVE, stem } from '../server/check.mjs';
import { isNumber, tokens } from '../server/words.mjs';
import { alike, missingFromSign } from './sign.js';

// Words that carry a fact wherever they stand. Words on one line may stand for each other.
const KEEP = {
  day: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'today', 'tomorrow', 'tonight', 'morning', 'afternoon', 'evening', 'daily', 'weekend weekends', 'weekday weekdays',
    'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],
  direction: ['left', 'right', 'north northern northbound', 'south southern southbound', 'east eastern eastbound', 'west western westbound', 'upstairs', 'downstairs', 'upper', 'lower', 'front forward', 'rear back', 'nearest closest near', 'opposite', 'behind', 'inside indoors interior', 'outside outdoors exterior'],
  colour: ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink'],
  place: ['platform platforms', 'gate gates', 'track tracks', 'pier', 'berth quay', 'deck decks', 'bay', 'ward', 'clinic', 'reception', 'entrance entrances', 'exit exits', 'lift lifts elevator elevators', 'stairs stair staircase staircases stairway stairways stairwell stairwells', 'escalator escalators',
    'assembly', 'classroom classrooms', 'gym gymnasium', 'cafeteria canteen', 'library', 'playground', 'office', 'pharmacy', 'toilet toilets restroom restrooms lavatory lavatories bathroom bathrooms', 'terminal', 'checkout checkouts', 'corridor hallway hallways', 'footbridge', 'desk', 'counter', 'lobby', 'pool'],
  person: ['children child', 'parents parent', 'students student pupils pupil', 'teachers teacher', 'staff', 'visitors visitor', 'patients patient', 'nurse nurses', 'doctor doctors', 'driver drivers'],
  condition: ['if when whenever should once', 'unless except', 'until till', 'before by', 'after once following', 'only just', 'without', 'during while', 'every each all', 'immediately now once quickly', 'always', 'approximately about roughly around nearly almost'],
};
const GROUP = new Map(); // word -> [kind, names of its groups]
for (const [kind, lines] of Object.entries(KEEP)) for (const line of lines) for (const w of line.split(' ')) { if (!GROUP.has(w)) GROUP.set(w, { kind, in: new Set() }); GROUP.get(w).in.add(line); }
// Said out of habit or politeness: free to go.
const MANNERS = new Set(`please thank thanks thankyou kindly attention ladies gentlemen welcome hello good sorry apologise apologize apologies regret inconvenience caused cause cooperation patience understanding
appreciate appreciated advised reminded remind note may wish would like ask asked request requested everyone time moment once more now again repeat this that these those here there will shall can could should must have has had been being am ever
also so then very just own such any all some our us we i my me its their them they he she his her him who which what where how than as if and or but because due order make sure ensure required able unable announcement special message information`.split(/\s+/));
// Plain words for formal ones.
const PLAINER = new Map(Object.entries({ remain: 'stay', depart: 'leave', cease: 'stop', commence: 'start', begin: 'start', initiate: 'start', proceed: 'go', assist: 'help', assistance: 'help', individual: 'people', person: 'people' }).map(([a, b]) => [stem(a), stem(b)]));
const same = (w) => { const s = alike(stem(w)); return PLAINER.get(s) ?? s; };
const plain = (text) => tokens(text).filter((w) => !isNumber(w) && !FILLER.has(w) && !NEGATIVE.has(w));
const shouting = (s) => (s.match(/\p{Lu}/gu) ?? []).length > (s.match(/\p{Ll}/gu) ?? []).length;

/** Words with a capital that are not just the first of a sentence: names of people, places, lines. */
export function names(text) {
  const s = String(text); if (shouting(s)) return [];
  const out = [];
  for (const m of s.matchAll(/\p{Lu}[\p{L}'’]*/gu)) {
    const first = /(?:^|[.!?:;]["”’)]?\s+|[\n"“]\s*)$/.test(s.slice(0, m.index)), w = tokens(m[0])[0];
    if (!w || isNumber(w) || /^I['’]/.test(m[0]) || ['am', 'pm', 'i', 'im'].includes(w) || GROUP.has(w)) continue;
    out.push({ said: m[0], w: same(w), first });
  }
  return out;
}
const quote = (l) => { const q = [...new Set(l)].map((x) => `“${x}”`); return q.length > 1 ? `${q.slice(0, -1).join(', ')} and ${q.at(-1)}` : q[0]; };
/** The word as it was written, for a message. */
const asSaid = (text, w) => String(text).match(new RegExp(`\\b${w}\\b`, 'i'))?.[0] ?? w;

export const sentences = (t) => String(t).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
const HELLO = new Set('good morning afternoon evening hi hello hey attention please listen everyone everybody all folks there hiya ladies and gentlemen'.split(' '));
/** "Morning, everyone." Nothing but a greeting, to nobody in particular. */
export const hello = (s) => { const w = tokens(s); return w.length > 0 && w.every((x) => HELLO.has(x)) && !w.every((x) => /^(?:all|there|everyone|everybody|and|please)$/.test(x)); };
/** "Thank you, and good night" asks for nothing, so its words are free to go. A sentence with a number, a "not" or a condition in it is never treated so. */
const manners = (s) => hello(s) || /\b(?:thanks?|thank you|welcome|apologi[sz]e|apologies|sorry|good (?:morning|afternoon|evening))/i.test(s) && !tokens(s).some((w) => isNumber(w) || NEGATIVE.has(w)) && !/\b(?:if|unless|until|before|after|please|must)\b/i.test(s) && !names(s).some((n) => !n.first);
const work = (t) => { const l = sentences(t), k = l.filter((s) => !manners(s)); return k.length ? k.join(' ') : String(t); };
const DIGIT = 'zero one two three four five six seven eight nine'.split(' ');
/** "Platform 15, one five" says one number twice. */
export const readOut = (t) => String(t).replace(/\b([\p{L}\d]+),? (zero|one|two|three|four|five|six|seven|eight|nine) (zero|one|two|three|four|five|six|seven|eight|nine)\b/giu, (m, n, a, b) => (tokens(n).join() === String(DIGIT.indexOf(a.toLowerCase()) * 10 + DIGIT.indexOf(b.toLowerCase())) ? n : m));
export const oneWay = (t) => readOut(t).replace(/\b(?:come|go|get) back\b(?: in(?:to|side)?\b)?/gi, 'return').replace(/\bre-?enter\b/gi, 'return')
  .replace(/\bcheck[ -]out\b/gi, 'checkout').replace(/\b(to|and|or|please|must|should|will) exit\b(?= (?:the|this|by|via|through|from|using|now|immediately|at)\b)/gi, '$1 leave')
  .replace(/(?<!\b(?:the|your|turn|keep|bear|far|to|on|and|or) )\bleft\b(?! (?:side|hand|door|exit|of|at|and right|or right))/gi, 'leave'); // "do not come back" is "do not return"
/** "All staff and students, ..." and "Attention shoppers": who is spoken to. A sign stands in front of them, so it need not say it. */
const greeting = (t) => new Set(sentences(t).flatMap((s) => { const m = /^(?:attention(?: please)?[,:]?\s+)?([^,.:]{0,60})[,.:]/i.exec(s); return m && tokens(m[1]).length <= 7 && !/\b(?:must|should|please|go|leave|if|when|will|can|may|are|is|have)\b/i.test(m[1]) ? tokens(m[1]) : []; }));

/** onSign: `script` is a sign beside the speaker. @returns {{code: string, words: string[], say: string}[]} */
export function lostFacts(original, script, { onSign = false } = {}) {
  const spokenTo = onSign ? greeting(original) : new Set(), whole = tokens(oneWay(original)); original = oneWay(work(original)).replace(/^good (?:morning|afternoon|evening)\b/i, 'Hello'); script = oneWay(script); // "Good evening, shoppers" gives no time
  const out = [], bad = (code, words, say) => { if (words.length) out.push({ code, words: [...new Set(words)], say }); };
  const a = tokens(original), b = tokens(script), inA = new Set(a.map(same)), inB = new Set(b.map(same));
  const m = missingFromSign(original, script);
  bad('number-lost', m.numbers, `${quote(m.numbers)} would be lost.`);
  bad('number-new', m.added, `${quote(m.added)} was never said.`);
  // "You do not need to leave" is not "do not leave".
  const BAN = /\b(?:do not|don['’]?t|must not|mustn['’]?t|never) (?!need\b|have to\b)(\w+)/gi, barred = (t) => new Set([...t.matchAll(BAN)].map((x) => same(x[1]))), free = new Set([...original.matchAll(/(?:(?:\bnot|n['’]t|\bdont) (?:need|have) to|\bneedn['’]?t|\bneed not|\bno need to|\bno need for \w+ to) (\w+)/gi)].map((x) => same(x[1]))), was = barred(original);
  const bans = [...barred(script)].filter((v) => free.has(v) && !was.has(v)); bad('ban-new', bans, 'Something nobody has to do became something nobody may do.');
  bad('no-lost', m.negatives, `The warning ${quote(m.negatives)} would be lost.`);
  bad('meaning', m.refused, `${quote(m.refused)} is not what was said.`);
  // Names both ways. A word at the start of a sentence is a name only if the other text also treats it as one, or it is nowhere in it.
  const A = names(original), B = names(script);
  const goneNames = A.filter((n) => !n.first && !inB.has(n.w) && !spokenTo.has(tokens(n.said)[0])).map((n) => n.said), newNames = B.filter((n) => !n.first && !inA.has(n.w)).map((n) => n.said);
  bad('name-lost', goneNames, `The name ${quote(goneNames)} would be lost.`); bad('name-new', newNames, `The name ${quote(newNames)} was never said.`);
  // Days, directions, places, people and conditions, both ways.
  const has = (list, w) => { const g = GROUP.get(w); return list.some((x) => x === w || same(x) === same(w) || [...(GROUP.get(x)?.in ?? [])].some((l) => g.in.has(l))); };
  const loose = new Set(['once', 'should', 'just', 'now', 'all', 'each', 'every', 'by', 'back', 'while', 'when', 'right', 'march', 'following', 'near', 'forward', 'quickly', 'about', 'around', 'nearly', 'almost']); // often not a fact, so never the reason to refuse on their own
  const gone = a.filter((w) => GROUP.has(w) && !loose.has(w) && !has(b, w) && !(onSign && w === 'immediately') && !(GROUP.get(w).kind === 'person' && spokenTo.has(w))), come = b.filter((w) => GROUP.has(w) && !loose.has(w) && !['if', 'only', 'before', 'after'].includes(w) && !has(whole, w)); // "Good evening" may be kept
  const lost = [...new Set(gone)].map((w) => asSaid(original, w)), added = [...new Set(come)].map((w) => asSaid(script, w));
  bad('word-lost', lost, `${quote(lost)} would be lost.`); bad('word-new', added, `${quote(added)} was never said.`);
  return out;
}

/** Parts of the announcement of which most is gone, apart from good manners. `kept`: phrases that were carried over in other words, copied from it. */
export function droppedParts(original, script, kept = []) {
  const inB = new Set(tokens(oneWay(script)).map(same)), flat = (t) => ` ${tokens(t).join(' ')} `, out = [];
  for (const s of sentences(work(original))) for (const part of s.split(/[,;:]\s|\s(?:and|but|or)\s/i)) {
    if (hello(part) || /^(?:it['’]?s )?(?:so )?(?:lovely|good|nice|great) to see you(?: all)?[.!]?$/i.test(part.trim())) continue;
    const w = [...new Set(plain(oneWay(part)).filter((x) => !MANNERS.has(x)))]; if (!w.length || kept.some((k) => flat(k).includes(flat(part)) || flat(part).includes(flat(k)))) continue;
    const gone = w.filter((x) => !inB.has(same(x))); if (gone.length * 2 >= w.length) out.push(part.trim().replace(/[.!?]+$/, ''));
  }
  return [...new Set(out)];
}
const WHEN = /\b(?:if|when|whenever|unless|should (?:you|there|the)|in (?:the \w+ ?event|the unlikely event|case|an? (?:\w+ )?(?:emergency|evacuation|fire|alarm|event)|the case)|during|(?:up)?on (?:hearing|arrival|seeing)|(?:will|may) be (?:told|asked|instructed|directed))\b/i;
/** "If you cannot use the stairs, go to the refuge", then "I repeat: go to the refuge": that sends everyone there. Gives the sentences of the announcement that became an order to everyone now. */
export function orderedNow(original, script) {
  const LATER = /\b(?:will|may) be (?:told|asked|instructed|directed)\b/i, TOLD = /\b(?:told|tells?|ask(?:ed|s)?|instruct(?:ed|s)?|direct(?:ed|s)|says?)\b/i, near = (r) => { const w = new Set(plain(oneWay(r)).map(same)), at = list.map((x) => [...w].filter((y) => x.w.has(y)).length), top = Math.max(0, ...at); return top ? at.map((n) => n === top) : []; };
  const list = sentences(original).map((s) => ({ s, w: new Set(plain(oneWay(s)).map(same)) })), out = new Set(), said = /\bI repeat\b[:,]?(.*)$/is.exec(script)?.[1] ?? '';
  const all = (hit, re) => hit.some(Boolean) && hit.every((h, i) => !h || re.test(list[i].s));
  if (!WHEN.test(said)) for (const r of sentences(said)) { const hit = near(r); if (all(hit, WHEN)) out.add(list[hit.indexOf(true)].s); }
  // "You will be told to put on a lifejacket" is not "put on a lifejacket".
  for (const r of sentences(script)) { const hit = near(r); if (!TOLD.test(r) && !WHEN.test(r) && all(hit, LATER)) out.add(list[hit.indexOf(true)].s); }
  return [...out];
}
const nearest = (list, r) => { const w = new Set(plain(oneWay(r)).map(same)), at = list.map((s) => { const x = new Set(plain(oneWay(s)).map(same)); return [...w].filter((y) => x.has(y)).length; }), top = Math.max(0, ...at); return top ? list.filter((_, i) => at[i] === top) : []; };
/** The sentences of the announcement that hold a condition, when the sign has none, or when the line that says the same has none. */
export const unconditional = (original, sign) => {
  // "Swimming is on, but if you have no slip, stay here" is two things: only the second has a condition. "Take the lift if you have bags" is one.
  const list = sentences(original), parts = list.flatMap((s) => { const m = /\b(?:if|unless|when|whenever)\b/i.exec(s); if (!m) return [s]; const at = Math.max(...[...s.slice(0, m.index).replace(/[,;:\s]+(?:(?:but|and|so|or)\s+)?$/i, (x) => (/[,;:]/.test(x) ? '\u0000'.repeat(x.length) : x)).matchAll(/\u0000+|[,;:] /g)].map((x) => x.index), 0); return at ? [s.slice(0, at), s.slice(at)] : [s]; });
  const without = sentences(sign).filter((r) => !IFFY.test(r) && !WHEN.test(r)).map((r) => nearest(parts, r)).filter((hit) => hit.length && hit.every((s) => /\b(?:if|unless|when|whenever)\b/i.test(s)));
  return without.length ? without[0] : (IFFY.test(sign) ? [] : list.filter((s) => WHEN.test(s)));
};
const IFFY = /\b(?:if|when|whenever|unless|until|till|during|while|once|after|before|should|emergency|case|event|on hearing|only)\b/i;
const DANGER = /\b(?:armed|gun|threats?|bomb|tornado|storm|thunderstorm|hurricane|flood(?:ing)?|fire|smoke|gas|leak|lockdown|warning|explosion|electric\w*)\b/gi, HOPE = /\b(?:expect|plan|hope|aim|intend|might|may|should be)\b/i;
/** Dangers the announcement names and the sign does not. */
export const unnamed = (original, sign) => { const on = new Set(tokens(sign).map(same)); return [...new Set((work(original).match(DANGER) ?? []).map((w) => w.toLowerCase()))].filter((w) => !on.has(same(w)) && !(same(w) === same('warning') && on.size)); };
/** "We expect to reopen at 5" is not "we will reopen at 5". */
export const promised = (original, script) => { const o = sentences(original).filter((s) => /\b(?:we|it|service|play|they)\b/i.test(s) && /\b(?:expect|plan|hope|aim|intend)s?\b/i.test(s)); return o.length > 0 && !HOPE.test(script); };
const PEOPLE = /\b(?:patients?|visitors?|staff|students?|pupils?|passengers?|customers?|shoppers?|guests?|parents?|teachers?|employees|residents|travell?ers|drivers|children|families)\b/gi;
/** "Patients and visitors, this is for you", when the announcement first speaks to everyone. */
export function narrower(original, script) {
  const list = sentences(original).filter((x) => !hello(x)), of = (t) => (t.match(PEOPLE) ?? []).map((w) => stem(w.toLowerCase())), opening = of(sentences(script).find((x) => !hello(x)) ?? ''), first = of(list[0] ?? ''), later = of(list.slice(1).join(' '));
  return opening.filter((w) => !first.includes(w) && later.includes(w));
}
/**
 * The script with its second saying, put together by code so that the second is the first, word for word.
 * A short one is said again whole. Of a long one only `again` is, and nothing at all if it holds a condition: half of it could sound like an order.
 */
export function sayTwice(original, list, again = []) {
  const s = list.map((x) => String(x).trim()).filter((x) => tokens(x).length && !/^I repeat/i.test(x)).filter((x, i, l) => !l.some((y, j) => j !== i && ` ${tokens(y).join(' ')} `.includes(` ${tokens(x).join(' ')} `) && (j < i || tokens(y).length > tokens(x).length))), // a sentence that is part of another adds nothing, and may have lost its "if"
    size = (l) => l.join(' ').split(/\s+/).length, opens = (x) => !/\d/.test(x) && !names(x).some((n) => !n.first) && (hello(x) || /^(?:attention|please listen|listen|everyone|good )/i.test(x) && size([x]) <= 5 || /this is for you\.?$/i.test(x)), body = s.length > 1 && opens(s[0]) ? s.slice(1) : s;
  const leans = /^(?:then|it|they|them|this|these|those|that|there|also|and|but|or|however|after that|next|he|she)\b/i, some = body.filter((x) => again.includes(s.indexOf(x) + 1) && !leans.test(x)).slice(0, 3);
  const twice = size(body) <= 42 ? body : WHEN.test(original) ? [] : some;
  return [...s, ...(twice.length ? ['I repeat:', ...twice] : [])].join(' ');
}
/** Is anything of the fact still in the words that are said to carry it? "Attention please" does not carry a tornado warning. */
export const carries = (now, said) => { const w = plain(oneWay(said)).filter((x) => !MANNERS.has(x)), n = new Set(tokens(oneWay(now)).map(same)); return !w.length || w.some((x) => n.has(same(x))); };
/** Of the facts Claude lists, those it put mostly in other words. Code cannot judge these, so the page shows them to the person who will read them out. */
export const saidDifferently = (facts) => facts.filter((f) => { const w = [...new Set(plain(f.said).filter((x) => !MANNERS.has(x)))], now = new Set(tokens(oneWay(f.now)).map(same)); return w.length > 0 && w.filter((x) => !now.has(same(x))).length * 2 > w.length; });
/** What the two texts say in different words: shown to the person who will read the script out. */
export function changedWords(original, script) {
  const a = new Set(tokens(original).map(same)), b = new Set(tokens(script).map(same));
  const pick = (t, other) => [...new Set(plain(t).filter((w) => !MANNERS.has(w) && !other.has(same(w))))];
  return { out: pick(original, b), in: pick(script, a) };
}
/** Is the fact on the sign? Every number and name of it, its "not", and at least half of its other words. */
export function onSign(fact, sign) {
  const all = tokens(oneWay(sign)), has = new Set(all.map(same)), refuses = all.some((w) => NEGATIVE.has(w));
  const there = (t) => {
    const l = tokens(oneWay(t)), w = [...new Set(plain(oneWay(t)).filter((x) => !MANNERS.has(x) && !/^(?:from|to|at|in|on|of|by|with|into|will|leaves?|goes|is|are)$/.test(x)).map(same))], firm = names(t).filter((n) => !n.first).map((n) => n.w), kept = w.filter((x) => has.has(x)).length;
    return l.length > 0 && l.filter(isNumber).every((n) => all.includes(n)) && firm.every((n) => has.has(n)) && (refuses || !l.some((x) => NEGATIVE.has(x))) && kept * 2 >= w.length && (kept > 0 || l.some(isNumber));
  };
  return there(fact.now) || there(fact.said);
}
