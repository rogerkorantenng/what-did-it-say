// Copies what the page shows about all 27 announcements out of the saved listens: node scripts/all-announcements.mjs
// Nothing is worked out here except adding up, over the 20 listens, how often each word was lost.
import { readFileSync, writeFileSync } from 'node:fs';
const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const sources = Object.fromEntries(json('media/SOURCES.json').map(s => [s.id, s]));
const PLACES = [[/^ferry/, 'Staten Island Ferry, New York'], [/^evacuate|^emergency|^pa-/, 'A university building, Singapore'], [/^starflyte/, 'The ferry Starflyte, Auckland'], [/^stena/, 'Stena Line ferry, Belfast'], [/^flight/, 'A flight from Delhi to Guwahati'], [/^grandcentral/, 'Grand Central, New York']];
const add = (pairs, who) => pairs[0][who].lost.map((_, i) => pairs.reduce((n, p) => n + p[who].lost[i], 0));
const clips = json('evidence/real-lift/frozen.json').clips.map(({ id }) => {
  const p = json(`evidence/listens/paired/${id}.json`), s = sources[id];
  return { id, place: PLACES.find(([r]) => r.test(id))[1], words: p.words, draws: p.draws, loss: add(p.pairs, 'loss'), young: add(p.pairs, 'young'), title: s.title, by: s.creator, page: s.page_url, licence: s.licence, licenceUrl: s.licence_url };
});
clips.sort((a, b) => PLACES.findIndex(x => x[1] === a.place) - PLACES.findIndex(x => x[1] === b.place));
writeFileSync(new URL('../src/later/all.json', import.meta.url), JSON.stringify(clips) + '\n');
console.log(clips.length, 'announcements');
