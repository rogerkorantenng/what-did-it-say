#!/usr/bin/env node
// Applies evidence/listens/OPENING-RULE.md to evidence/listens/paired/*.json and writes evidence/listens/opening.json
import { readFileSync, writeFileSync } from 'node:fs';
import { splitWords } from '../src/engine/align.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')), list = (d) => (Array.isArray(d) ? d : d.cases ?? d.clips);
const sources = list(read('media/SOURCES.json')), keyed = [...list(read('evidence/question/cases-heldout.json'))];
for (const id of ['evacuate-stairs', 'ferry-lifejackets']) keyed.push(list(read('evidence/question/cases-real.json')).find((c) => c.id === id));
const sum = (a) => a.reduce((x, y) => x + y, 0), bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}:]/gu, '');
const lower = (a) => [...a].sort((x, y) => x - y)[Math.ceil(a.length / 2) - 1], median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length / 2; return s.length % 2 ? s[m - 0.5] : (s[m - 1] + s[m]) / 2; };

// The rule says a different place, and two people recorded the Staten Island Ferry.
const placeOf = (s) => (/Staten Island/.test(s.title) ? 'Staten Island Ferry' : /Singapore Management University/.test(s.title) ? 'Singapore Management University' : /^Starflyte/.test(s.title) ? 'Starflyte ferry' : s.page_url);

const rows = keyed.map(({ id, keys }) => {
  const { words, pairs, draws } = read(`evidence/listens/paired/${id}.json`), n = words.length;
  const lost = (who) => pairs.map((p) => sum(p[who].lost)), young = lost('young'), loss = lost('loss');
  const perWord = (who) => words.map((_, i) => sum(pairs.map((p) => p[who].lost[i]))), wy = perWord('young'), wl = perWord('loss');
  const want = new Set(keys.flatMap((k) => splitWords(k)).map(bare));
  const nearly = (a) => a.filter((x) => n - x <= 1).length;
  const askable = words.flatMap((w, i) => (want.has(bare(w)) && draws - wy[i] >= 16 && wl[i] >= 10 ? [`${w} (${wl[i]} against ${wy[i]})`] : []));
  const gaps = pairs.map((_, i) => (loss[i] - young[i]) / n), shown = pairs.find((_, i) => loss[i] === lower(loss)).seed;
  const collapse = { young: nearly(young), loss: nearly(loss) };
  return {
    id, place: placeOf(sources.find((s) => s.id === id)), words: n, gap: median(gaps), meanGap: sum(gaps) / draws, eligible: collapse.young <= 2 && collapse.loss <= 2 && askable.length > 0,
    collapse, askable, shown, listens: { draws, shown, loss: wl, young: wy, middleLoss: lower(loss), middleYoung: lower(young), nearlyAll: collapse.loss },
  };
});
const order = (id) => sources.findIndex((s) => s.id === id);
rows.sort((a, b) => b.gap - a.gap || b.meanGap - a.meanGap || order(a.id) - order(b.id));
const ok = rows.filter((r) => r.eligible), first = ok[0], second = ok.find((r) => r.place !== first?.place);
writeFileSync(new URL('../evidence/listens/opening.json', import.meta.url), JSON.stringify({ rule: 'evidence/listens/OPENING-RULE.md', first: first?.id ?? null, second: second?.id ?? null, clips: rows }, null, 1));
for (const r of rows) console.log(`${r.eligible ? 'yes' : ' no'}  ${r.id.padEnd(24)} gap ${(100 * r.gap).toFixed(0).padStart(3)}  lost ${r.listens.middleLoss}/${r.listens.middleYoung} of ${r.words}  collapsed ${r.collapse.loss}/${r.collapse.young}  ${r.askable.join(', ')}`);
console.log('first:', first?.id ?? 'none', '| second:', second?.id ?? 'none');
