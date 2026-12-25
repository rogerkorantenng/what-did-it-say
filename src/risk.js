// How often a word was lost when we played announcement sentences through the simulated hearing loss and a speech model
// wrote down what it caught. The counts are in risk.json, made by scripts/risk-table.mjs from evidence/risk/. No opinion is asked.
import table from './risk.json' with { type: 'json' };
import { FILLER } from '../server/check.mjs';
import { isNumber, tokens } from '../server/words.mjs';
import { names } from './facts.js';

export const BASIS = table.basis;
const key = (w) => String(w).toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9':]/g, '').replace(/^'+|'+$/g, '');
const SMALL = new Set('please will this there here now then so our us we i they them their has have had been may can should must would could who what which when where how he she his her its if as all also just very more some such than into onto over up out off about'.split(' '));

/** One entry a word: {word, risk (share of listens lost, or null), listens, heardAs, from: 'word' | 'names', marked}. */
export function riskOf(text) {
  const words = String(text).split(/\s+/).filter((w) => tokens(w).length), named = new Set(names(text).filter((n) => !n.first).map((n) => key(n.said)));
  return words.map((word) => {
    const k = key(word), parts = tokens(word).filter(isNumber).length ? spell(word) : [k], rows = parts.map((p) => table.words[p]).filter(Boolean);
    let from = 'word', risk = null, listens = 0, heardAs = null;
    if (rows.length === parts.length) { const worst = rows.reduce((a, b) => (b[0] / b[1] > a[0] / a[1] ? b : a)); risk = worst[0] / worst[1]; listens = worst[1]; heardAs = worst[2] ?? null; }
    else if (named.has(k)) { from = 'names'; risk = table.names[0] / table.names[1]; listens = table.names[1]; }
    const small = tokens(word).every((t) => FILLER.has(t)) || SMALL.has(k);
    return { word, risk, listens, heardAs, from, small, marked: !small && risk !== null && risk >= table.mark };
  });
}
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = [, , 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** "10:42" as it is read out: ten, forty, two. */
export function spell(word) {
  return tokens(word).flatMap((t) => { if (!isNumber(t)) return [t]; const n = Number(t); if (n < 20) return [ONES[n]]; if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])]; return [...t].map((d) => ONES[+d]); });
}
