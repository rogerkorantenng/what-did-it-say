// Words that come in opposites, and whether a sign has turned one round: "stay on the ice" for "stay off the ice".
// A side counts only for the thing it is said of, and with or without a "not": "do not leave the doors open" is a fair way to say
// "keep the doors closed". Where the words could mean something else, nothing is raised.
import { FILLER, NEGATIVE, stem } from '../server/check.mjs';
import { isNumber, tokens } from '../server/words.mjs';
import { alike, clauses, saysNo } from './sign.js';

const PLAIN = new Set('use go get come keep stay leave stand hold turn switch bear move step walk run please take will side only then until while during ha have ar now safely your there here next up down'.split(' ').map(stem));
const words = (list) => list.filter((w) => !FILLER.has(w) && !NEGATIVE.has(w) && !isNumber(w)).map((w) => alike(stem(w)));
const VEHICLE = '(?:train|ferry|bus|boat|flight|plane|aircraft|coach|tram|ship|service|it|\\d)';
const CLOSED = /\b(?:closed|shut|cancelled|avoid|out of (?:use|order|service))\b/i, TIMED = /\b(?:until|till|before|after|from|at|when|again|once)\b/i;

/**
 * where: 'of' for a word that tells one thing from another (the north exit), 'after' for one that points at what follows (off the ice),
 * 'clause' for one that says something of the whole clause (the doors are closed).
 */
const PAIRS = [
  { where: 'of', sides: { left: /\b(?<=\b(?:turn|go|keep|bear|stand|walk|sit|the|your|to|on|far|hold|move|step|stay|exit|by|and)\s)left\b(?!\s+(?:unattended|behind|over|open))|\bleft\b(?=\s+(?:side|hand|door|lane|handrail|exit))/i, right: /\bright\b(?!\s+(?:now|away|after|before|here|there))/i } },
  { where: 'of', sides: { north: /\bnorth(?:ern)?\b/i, south: /\bsouth(?:ern)?\b/i, east: /\beast(?:ern)?\b/i, west: /\bwest(?:ern)?\b/i } },
  { where: 'of', sides: { front: /(?<!\bin\s)\bfront\b/i, rear: /\brear\b/i } },
  { where: 'of', sides: { first: /\bfirst\b(?!\s+(?:aid|class|floor|come))/i, last: /\blast\b(?!\s+(?:minute|night|week|call))/i } },
  { where: 'after', sides: { on: /\b(?:go|stay|walk|get|step|stand|switch|turn)\s+on\b(?!\s+(?:board|to))|\b(?:switch|turn)\s+(?:\S+\s+){1,3}on\b(?!\s+silent)/i, off: /\boff\b(?!\s+(?:limits|peak|duty))/i } },
  { where: 'after', sides: { before: /\bbefore\b/i, after: /\bafter\b/i } },
  { where: 'after', sides: { up: /\b(?:go|walk|come|move|run|climb|head|way)\s+up\b/i, down: /\b(?:go|walk|come|move|run|climb|head|way)\s+down\b/i } },
  { where: 'after', bare: true, sides: { inside: /\b(?:inside|indoors)\b|\b(?:stay|wait|remain|stand|sit)\s+in\b/i, outside: /\b(?:outside|outdoors)\b|\bout of\b(?!\s+(?:use|order|service|bounds|reach))/i } },
  { where: 'clause', number: true, sides: { over: /\b(?:over|above|older than|more than)\b(?=\s+(?:the age of\s+)?NUMBER)/i, under: /\b(?:under|below|younger than|less than)\b(?=\s+(?:the age of\s+)?NUMBER)/i } },
  { where: 'clause', state: true, sides: { open: /\bopen\b/i, closed: /\b(?:closed|shut)\b/i } },
  { where: 'clause', sides: { arrives: new RegExp(`\\b${VEHICLE}\\s+(?:now\\s+|will\\s+)?(?:arrives?|arriving)\\b|^\\s*arrives\\b`, 'i'), departs: new RegExp(`\\b${VEHICLE}\\s+(?:now\\s+|will\\s+)?(?:departs?|departing|leaves?|leaving)\\b|^\\s*(?:departs|leaves)\\b`, 'i') } },
];
const figures = (s) => s.replace(/[\p{L}]+/gu, (w) => { const t = tokens(w.replace(/s$/i, '')); return t.length === 1 && isNumber(t[0]) && !/^(?:first|second|third)$/i.test(w) ? t[0] : w; }).replace(/(\d)s\b/g, '$1');

/** Every use of a pair in a text: which side, of what, and whether the clause refuses it. */
function uses(text, pair) {
  const out = [];
  for (const raw of clauses(text)) {
    const c = figures(raw), hits = Object.entries(pair.sides).map(([side, re]) => [side, new RegExp(re.source.replaceAll('NUMBER', '\\d'), 'i').exec(c)]).filter(([, m]) => m);
    if (hits.length !== 1) { for (const [side] of hits) out.push({ side, unclear: true, raw, things: words(tokens(c)), all: words(tokens(c)), numbers: [] }); continue; }
    const [[side, m]] = hits, own = tokens(m[0]), t = tokens(c), rest = tokens(c.slice(m.index + m[0].length));
    const minus = (list) => words(list.filter((w) => !own.includes(w))).filter((w) => !PLAIN.has(w));
    let things = minus(t); if (!things.length && pair.where === 'of') things = words(t.filter((w) => !own.includes(w) && !/^(?:side|up|down)$/.test(w))); // "walk on the left"
    // What follows, as far as the next small word: "off the ice", "before the show starts"
    if (pair.where === 'after') { const near = []; for (const w of rest) { if (near.length && FILLER.has(w)) break; if (!FILLER.has(w)) near.push(w); if (near.length > 2) break; } const x = minus(near); if (x.length) things = x; else if (/^(?:switch|turn)/i.test(m[0])) things = minus(tokens(c)); }
    const no = saysNo(c) || (!pair.state && CLOSED.test(c));
    out.push({ side, no, only: /\bonly\b/i.test(c), things, all: words(t), numbers: t.filter(isNumber), raw: raw.trim(), timed: TIMED.test(c.replace(m[0], ' ')), asks: /\b(?:if|when|once|unless)\b/i.test(c) });
  }
  return out;
}

const until = (u) => /\buntil\b/i.test(u.raw);
const alikeThing = (a, b) => (a.numbers.length && b.numbers.length ? a.numbers.some((n) => b.numbers.includes(n)) : a.things.some((w) => b.things.includes(w)));

/** Clauses of the sign that have the other side of a pair, where the announcement has only this one. */
export function turnedRound(sign, transcript) {
  const out = [];
  for (const pair of PAIRS) {
    const said = uses(transcript, pair), on = said.length ? uses(sign, pair) : [];
    for (const u of on) {
      if (u.unclear || u.asks && pair.where !== 'after' && !said.some((x) => x.asks)) continue;
      const about = said.filter((x) => alikeThing(u, x) && (x.unclear || x.no === u.no));
      if (!about.length || about.some((x) => x.unclear || x.side === u.side)) continue;
      // The sign has the said side too, of the same thing: it is not turned round, or not clearly.
      if (on.some((x) => x !== u && x.side !== u.side && about.some((y) => y.side === x.side) && (x.unclear || (x.no === u.no && alikeThing(x, u))))) continue;
      if (pair.state && ((u.timed || about.some((x) => x.timed)) && !(until(u) && about.every(until)) || apart(u.raw, about.map((x) => x.raw)))) continue; // "closed until ten" and "open at ten"
      if (pair.number && !u.things.every((w) => about.some((x) => x.all.includes(w)))) continue; // "children over five pay"
      out.push(u.raw);
    }
  }
  return out;
}
/** "The south exit is open" is not about the north exit. */
function apart(clause, others) {
  return PAIRS.filter((p) => p.where === 'of').some((p) => { const [a, ...b] = [clause, ...others].map((c) => uses(c, p)[0]?.side); return a && b.every((x) => x && x !== a); });
}

/** Does a clause say the same as another by using the opposite with, or without, a "not"? "Do not leave them open" and "keep them closed" do. */
export function sameByOpposite(a, b) {
  return PAIRS.some((p) => uses(a, p).some((x) => uses(b, p).some((y) => !x.unclear && !y.unclear && x.side !== y.side && x.no !== y.no && (alikeThing(x, y) || (p.bare && (!x.things.length || !y.things.length))) && (p.state || p.where === 'after' && (x.no || x.only) || x.only || y.only))));
}
