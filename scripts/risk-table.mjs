#!/usr/bin/env node
// Counts, for each word, how often it was lost in evidence/risk/listens.jsonl, and writes src/risk.json for the page.
import { readFileSync, writeFileSync } from 'node:fs';
import { splitWords } from '../src/engine/align.js';
import { isNumber, tokens } from '../server/words.mjs';
import { FILLER } from '../server/check.mjs';
const text = Object.fromEntries(JSON.parse(readFileSync('evidence/risk/sentences.json', 'utf8')).map((x) => [x.id, x.text])), W = {};
const listens = readFileSync('evidence/risk/listens.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
let all = 0, lost = 0;
for (const r of listens) splitWords(text[r.id]).forEach((w, i) => {
  const k = w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']/g, ''), o = W[k] ??= { n: 0, lost: 0, as: {}, capital: 0 };
  o.n++; all++; if (/^[A-Z]/.test(w) && i) o.capital++;
  if (r.loss.lost[i]) { o.lost++; lost++; const a = String(r.loss.as[i] || '').toLowerCase().replace(/[.,!?]/g, ''); if (a) o.as[a] = (o.as[a] ?? 0) + 1; }
});
const PLACE = 'oxford leeds glasgow brighton york bristol cardiff dover boston chicago newark reading swindon stratford cambridge liverpool edinburgh southampton manchester washington'.split(' ');
const names = PLACE.reduce((a, k) => [a[0] + W[k].lost, a[1] + W[k].n], [0, 0]);
// What was heard is given only if it is one or two real words and came up more than once.
const words = Object.fromEntries(Object.entries(W).filter(([, o]) => o.n >= 6).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, o]) => {
  const top = Object.entries(o.as).sort((a, b) => b[1] - a[1])[0]; return [k, [o.lost, o.n, ...(top && top[1] > 1 && top[0].split(' ').length < 3 && tokens(top[0]).join() !== tokens(k).join() ? [top[0]] : [])]];
}));
const plain = Object.entries(words).filter(([k, [, n]]) => n >= 6 && !FILLER.has(k) && !isNumber(tokens(k)[0] ?? '') && !PLACE.includes(k));
const clear = plain.filter(([, [l, n]]) => l / n <= .1).map(([k]) => k), often = plain.filter(([, [l, n]]) => l / n >= .5).map(([k]) => k);
writeFileSync('src/risk.json', JSON.stringify({ basis: { sentences: Object.keys(text).length, listens: listens.length, words: Object.keys(words).length, lost: +(100 * lost / all).toFixed(1) }, mark: .4, names, clear, often, words }).replace(/("words":\{|\],)"/g, '$1\n"') + '\n');
console.log(listens.length, 'listens', Object.keys(words).length, 'words', 'lost', (100 * lost / all).toFixed(1), 'names', names, '\nCLEAR', clear.join(' '), '\nOFTEN', often.join(' '));
