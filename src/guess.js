// How much of the answer is in what a reader typed. What counts is the part that was lost: the rest was on the page.
import { FILLER, NEGATIVE, stem } from '../server/check.mjs';
import { contains, isNumber, tokens } from '../server/words.mjs';
import { alike } from './sign.js';

const content = (text) => tokens(text).filter((w) => isNumber(w) || (!FILLER.has(w) && !NEGATIVE.has(w))), same = (w) => (isNumber(w) ? w : alike(stem(w)));
/** @returns {'all' | 'some' | 'none'} */
export function howMuch(typed, answer, words) {
  if (contains(typed, answer)) return 'all';
  const gone = new Set(words.filter((w) => w.before.lost).flatMap((w) => tokens(w.word)).map(same)), whole = [...new Set(content(answer).map(same))], lost = whole.filter((w) => gone.has(w));
  const need = lost.length ? lost : whole, has = new Set(content(typed).map(same)), n = need.filter((w) => has.has(w)).length;
  const no = (t) => tokens(t).some((w) => NEGATIVE.has(w)); if (no(answer) && !no(typed)) return n ? 'some' : 'none';
  return need.length && n === need.length ? 'all' : n ? 'some' : 'none';
}
