// Turns text into comparable tokens, so "15" matches "fifteen", "10:42" matches
// "ten forty two" and "8:30" matches "half past eight".

const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORDINALS = 'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ');
const TENTH = { twentieth: 20, thirtieth: 30, fortieth: 40, fiftieth: 50 };
const unit = (w) => { const i = UNITS.indexOf(w); return i >= 0 ? i : ORDINALS.indexOf(w); };

export const isNumber = (t) => /^\d+$/.test(t);

const split = (text) => String(text).toLowerCase()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\b([ap])\.\s?m\b\.?/g, '$1m')
  .replace(/['’]/g, '')
  .replace(/(\d),(?=\d{3}\b)/g, '$1')
  .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
  .match(/[a-z]+|\d+/g) ?? [];

/** Lower-case tokens with number words turned into digits. */
export function tokens(text) {
  const raw = split(text), out = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i];
    if (isNumber(w)) { out.push(String(Number(w))); continue; }
    // "nine oh five" is 9:05
    if ((w === 'oh' || w === 'o') && out.length && isNumber(out.at(-1)) && unit(raw[i + 1] ?? '') > 0) continue;
    let n = TENS[w] ?? TENTH[w] ?? (unit(w) >= 0 ? unit(w) : null);
    if (n === null) { out.push(w); continue; }
    if (TENS[w]) { const u = unit(raw[i + 1] ?? ''); if (u > 0 && u < 10) { n += u; i++; } }
    if (raw[i + 1] === 'hundred' && n > 0 && n < 100) {
      n *= 100; i++;
      const j = raw[i + 1] === 'and' ? i + 2 : i + 1;
      const t = TENS[raw[j]], u = unit(raw[j] ?? '');
      if (t) { const v = unit(raw[j + 1] ?? ''); n += t; i = j; if (v > 0 && v < 10) { n += v; i++; } }
      else if (u > 0) { n += u; i = j; }
    }
    out.push(String(n));
  }
  return out;
}

/** Key used to look up saved replies. */
export const normalise = (text) => tokens(text).join(' ');

const BEFORE_A_TIME = new Set(['at', 'until', 'till', 'by', 'after', 'before', 'since', 'between', 'from']);

/** The transcript, plus other correct ways to write the same facts. */
function readings(text) {
  const base = tokens(text), clock = [], hour = [], joined = [];
  for (let i = 0; i < base.length; i++) {
    const [a, b, c] = [base[i], base[i + 1], base[i + 2]];
    if ((b === 'past' || b === 'to') && isNumber(c ?? '') && (a === 'half' || a === 'quarter' || (isNumber(a) && +a > 0 && +a < 60))) {
      const m = a === 'half' ? 30 : a === 'quarter' ? 15 : +a, h = +c;
      if (h >= 1 && h <= 12 && !(a === 'half' && b === 'to')) {
        clock.push(...(b === 'past' ? [`${h}`, `${m}`] : [`${h === 1 ? 12 : h - 1}`, `${60 - m}`]));
        i += 2; continue;
      }
    }
    if (a === 'noon' || a === 'midday' || a === 'midnight') clock.push('12', '0'); else clock.push(a);
  }
  for (let i = 0; i < base.length; i++) {
    hour.push(base[i]);
    const next = base[i + 1] ?? '';
    if (isNumber(base[i]) && +base[i] <= 24 && !isNumber(next) && next !== 'past' && next !== 'to' &&
      (BEFORE_A_TIME.has(base[i - 1]) || ['oclock', 'am', 'pm', 'o'].includes(next))) hour.push('0');
  }
  // digits read one at a time: "one six four" is 164
  for (let i = 0; i < base.length; i++) {
    let run = '';
    while (/^\d$/.test(base[i] ?? '')) run += base[i++];
    if (run) joined.push(run);
    if (i < base.length) joined.push(base[i]);
  }
  return [base, clock, hour, joined];
}

const SMALL = new Set(['a', 'an', 'the', 'oclock']);
const strip = (ts) => ts.filter((t) => !SMALL.has(t));

/** Is this word, number, time or phrase in the text, in order and unbroken? */
export function contains(text, phrase) {
  const p = strip(tokens(phrase));
  if (!p.length) return false;
  return readings(text).some((r) => {
    const t = strip(r);
    return t.some((_, i) => p.every((w, k) => t[i + k] === w));
  });
}

/** Do two ways of writing a number or time mean the same? "10:45" and "quarter to eleven" do. */
export function sameNumber(a, b) {
  const [x, y] = [a, b].map((s) => readings(s).map((r) => r.join(' ')));
  return x.some((r) => y.includes(r));
}

/** Every number or clock time written in a text, as phrases to look up. */
export function numbersIn(text) {
  // "second" is left out: it is also a unit of time
  const word = `(?:${[...UNITS, ...ORDINALS.filter((w) => w !== 'second'), ...Object.keys(TENS), ...Object.keys(TENTH)].sort((a, b) => b.length - a.length).join('|')})`;
  const run = `${word}(?:[ -](?:hundred(?: and)?|oh|${word})\\b)*`;
  const re = new RegExp(`\\b(?:half|quarter|\\d{1,2}|${run}) (?:past|to) (?:\\d{1,2}|${run})\\b|\\b\\d{1,2}[:.]\\d{2}(?!\\d)|\\d+|\\b${run}\\b`, 'gi');
  return String(text).match(re) ?? [];
}
