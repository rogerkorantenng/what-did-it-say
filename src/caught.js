// Which facts of an announcement got through, given which of its words were lost. Plain code, shared by the page and the test.
import { FILLER } from '../server/check.mjs';
import { contains, normalise, tokens } from '../server/words.mjs';

const slight = (w) => tokens(w).every((t) => FILLER.has(t));
// Words that sound the same. Whoever hears one has heard the other.
const ALIKE = new Map(['fare fair', 'aisle isle', 'gate gait', 'right write', 'weight wait', 'their there', 'for four', 'to two too', 'by buy bye', 'pier peer', 'quay key', 'brake break', 'sale sail', 'hear here', 'road rode', 'week weak', 'through threw', 'no know', 'one won', 'eight ate', 'plane plain', 'stairs stares', 'board bored', 'way weigh', 'our hour', 'be bee', 'see sea', 'meet meat', 'patients patience', 'site sight', 'allowed aloud', 'new knew', 'ward warred'].flatMap((l) => l.split(' ').map((w) => [w, l])));
const root = (w) => { const k = normalise(w).replace(/(?<=[a-z]{2}[^s])s$/, ''); return ALIKE.get(k) ?? ALIKE.get(normalise(w)) ?? k; };
/** "For" and "four". */
export const soundsSame = (a, b) => root(a) === root(b);
/** For facts: "door" for "doors" and "fair" for "fare" are the fact, caught. "Window" for "warning" is not. */
export const missed = (words, lost, heardAs) => words.map((w, i) => !!lost[i] && !(heardAs?.[i] && root(heardAs[i]) === root(w)));
/** Every place in `words` where `phrase` is said, as [from, to). */
export function places(words, phrase) {
  const out = [], size = Math.max(1, String(phrase).trim().split(/\s+/).length + 4);
  if (!normalise(phrase)) return out;
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j <= Math.min(words.length, i + size); j++) if (contains(words.slice(i, j).join(' '), phrase)) {
    if (!contains(words.slice(i + 1, j).join(' ') || ' ', phrase)) { out.push([i, j]); i = j - 1; }
    break;
  }
  return out;
}
/** Caught if, in at least one of the places it is said, none of its words was lost. Little words such as "the" are not counted. */
export function caught(words, lost, phrase) {
  return places(words, phrase).some(([i, j]) => { const k = []; for (let n = i; n < j; n++) if (!slight(words[n])) k.push(n); return (k.length ? k : [i]).every((n) => !lost[n]); });
}
/** How many of the facts were caught. key: 'said' in the visitor's own wording, 'now' in the clearer one. */
export const factsCaught = (facts, key, words, lost) => facts.map((f) => caught(words, lost, f[key]));
