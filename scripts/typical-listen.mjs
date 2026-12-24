#!/usr/bin/env node
// Which of the repeated listens does the page show? The typical one, by this rule and not by how it reads:
//   1. Sort the listens by how many words were lost and take the middle count (with an even number, the lower of the two middle ones).
//   2. Show the first listen, in seed order, that lost exactly that many words.
//   node scripts/typical-listen.mjs ferry-lifejackets evacuate-stairs
import { readFileSync } from 'node:fs';

export function typical(listens) {
  const count = (l) => l.lost.reduce((a, b) => a + b, 0);
  const sorted = listens.map(count).sort((a, b) => a - b), middle = sorted[Math.ceil(sorted.length / 2) - 1];
  return { seed: listens.find((l) => count(l) === middle).seed, lost: middle };
}

for (const id of process.argv.slice(2)) {
  const { listens } = JSON.parse(readFileSync(new URL(`../evidence/listens/${id}.json`, import.meta.url)));
  const t = typical(listens);
  console.log(`${id}\tseed ${t.seed}\t${t.lost} words lost`);
}
