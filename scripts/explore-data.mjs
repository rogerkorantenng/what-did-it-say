#!/usr/bin/env node
// Everything the "all 27 announcements" and "key words" screens show, copied from the evidence. No number is made here.
//   node scripts/explore-data.mjs [--sounds]     writes public/explore/index.json, and with --sounds the mp3 files beside it
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hearThree } from '../src/engine/hear.js';
import { splitWords } from '../src/engine/align.js';
import { sound } from './help-sounds.mjs';

const json = (f) => JSON.parse(readFileSync(f, 'utf8')), list = (d) => (Array.isArray(d) ? d : d.cases ?? d.clips), sum = (a) => a.reduce((s, v) => s + v, 0);
const clips = json('evidence/real-lift/frozen.json').clips, sources = list(json('media/SOURCES.json')), split = json('evidence/noise-or-hearing/result.json');
const help = existsSync('evidence/help/result.json') ? json('evidence/help/result.json') : null;
const second = readFileSync('evidence/noise-or-hearing/second.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const NAMES = {
  'grandcentral-track15': 'Train from track 15', 'grandcentral-track20': 'Train from track 20', 'grandcentral-bicycles': 'Bicycles at peak times',
  'evacuate-stairs': 'Leave by the stairs', 'evacuate-emergency': 'Building alarm', 'emergency-over': 'Emergency over', 'pa-test': 'Loudspeaker test',
  'ferry-lifejackets': 'Where the life jackets are', 'ferry-docking': 'While the ferry docks', 'ferry-emergency': 'In an emergency', 'ferry-crew': 'Finding the crew',
  'ferry2-stairways': 'Stay off the stairways', 'ferry2-help': 'If you need help', 'ferry2-emergency': 'Emergency instructions', 'ferry2-belongings': 'Unattended belongings',
  'starflyte-gangway': 'Using the gangways', 'starflyte-seated': 'Stay seated', 'starflyte-bins': 'Sorting your waste', 'starflyte-emergency': 'Await instructions', 'starflyte-lifejackets': 'Life jackets for everyone', 'starflyte-nosmoking': 'No smoking',
  'flight-remain-seated': 'Until the aircraft stops', 'flight-connecting': 'Connecting flights', 'stena-assembly': 'Go to the assembly station', 'stena-blasts': 'The alarm signal', 'stena-lift': 'Two people in the lift', 'stena-staff': 'Asking the staff',
};
const PLACES = [[/^ferry/, 'Staten Island Ferry, New York'], [/^(evacuate|emergency-over|pa-test)/, 'Singapore Management University'], [/^starflyte/, 'The ferry Starflyte, Auckland'], [/^stena/, 'Stena Line ferry, Belfast'], [/^flight/, 'A flight from Delhi to Guwahati'], [/^grandcentral/, 'Grand Central, New York']];
const counts = (listens, n) => Array.from({ length: n }, (_, i) => sum(listens.map((l) => l.lost[i])));
// As on the page: the lower middle count of words lost, and the first seed that has it.
const typical = (pairs) => { const l = pairs.map((p) => sum(p.loss.lost)), mid = [...l].sort((a, b) => a - b)[Math.ceil(l.length / 2) - 1]; return pairs[l.indexOf(mid)].seed; };
const one = (l) => ({ text: l.text, lost: l.lost });

const out = clips.map((c) => {
  const words = splitWords(c.words), pairs = json(`evidence/listens/paired/${c.id}.json`).pairs, two = second.filter((r) => r.id === c.id && r.seed > 0), src = sources.find((s) => s.id === c.id), n = words.length;
  const seed = typical(pairs), again = seed % 20 + 1, p = pairs[seed - 1], h = help?.per_clip.find((x) => x.id === c.id), d = split.per_clip.find((x) => x.id === c.id);
  const lost = { whisper: { young: counts(pairs.map((x) => x.young), n), loss: counts(pairs.map((x) => x.loss), n) }, second: { young: counts(two.map((x) => x.young), n), loss: counts(two.map((x) => x.loss), n) } };
  const kept = (a) => Math.round(1000 * (1 - sum(a) / (20 * n))) / 10, kinds = (k) => ({ young: kept(lost[k].young), loss: kept(lost[k].loss) });
  const listens = { young: one(p.young), loss: one(p.loss), again: one(pairs[again - 1].loss) }, f = `evidence/help/listens/whisper/${c.id}.json`;
  if (help) { const o = json(f).options; for (const k of ['louder', 'slower']) listens[k] = one(o[k][seed - 1]); listens.louderAgain = one(o.louder[again - 1]); }
  return {
    id: c.id, name: NAMES[c.id], place: PLACES.find(([r]) => r.test(c.id))[1], by: src.creator, page: src.page_url, licence: src.licence, licenceUrl: src.licence_url,
    words, key: h ? words.map((w) => h.key_words.includes(w)) : null, draws: 20, lost, kept: { whisper: kinds('whisper'), second: kinds('second') },
    mostLost: words.map((w, i) => ({ i, word: w, loss: lost.whisper.loss[i], young: lost.whisper.young[i] })).sort((a, b) => b.loss - a.loss || a.young - b.young || a.i - b.i).slice(0, 3),
    hearingMadeTheDifference: d.hearing_loss_made_the_difference, shownSeed: seed, listens, help: h?.judges ?? null,
  };
}).sort((a, b) => (b.kept.whisper.young - b.kept.whisper.loss) - (a.kept.whisper.young - a.kept.whisper.loss));
if (out.some((c) => !c.name)) throw new Error('a clip has no name');
mkdirSync('public/explore', { recursive: true });
const both = json('evidence/noise-or-hearing/both.json').words_kept_percent;
writeFileSync('public/explore/index.json', JSON.stringify({ clips: out, all: { whisper: both.whisper, second: both.second_model }, help: help && { verdict: help.verdict, judges: help.judges, clipsByVerdict: help.clips_by_verdict_whisper } }));

if (process.argv.includes('--sounds')) for (const c of clips) {
  const { shownSeed: seed } = out.find((x) => x.id === c.id), again = seed % 20 + 1;
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', c.file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const at = { hearing: 'quarter70s', room: 'busy' }, pair = hearThree(x, null, { ...at, seed });
  const sounds = { young: pair.normal, loss: pair.before, again: hearThree(x, null, { ...at, seed: again }).before, louder: sound(c, 'louder', seed), louderAgain: sound(c, 'louder', again), slower: sound(c, 'slower', seed) };
  for (const [k, y] of Object.entries(sounds)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '40k', join('public/explore', `${c.id}-${k}.mp3`)], { input: Buffer.from(Float32Array.from(y).buffer) });
}
console.log(out.map((c) => `${c.id} ${c.kept.whisper.young}/${c.kept.whisper.loss} | ${c.kept.second.young}/${c.kept.second.loss} | ${c.mostLost.map((w) => w.word).join(' ')}`).join('\n'));
