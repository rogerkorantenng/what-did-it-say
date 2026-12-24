#!/usr/bin/env node
// The announcements that evidence/question/MORE-RULE.md picks, made into samples like the ones on the page.
//   WP_MODELS=/path MEDIA=/path/to/media WORK=/empty/folder node scripts/more-samples.mjs
// One run of scripts/precompute.mjs each, at the seed the typical-listen rule gives, then checked against the saved 20 listens.
// Writes public/samples/<id>/ and evidence/question/more-index.json. Clips already made are not run again.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const json = (f) => JSON.parse(readFileSync(f, 'utf8')), sum = (a) => a.reduce((x, y) => x + y, 0);
const { WORK, MEDIA = 'media' } = process.env, lower = (a) => [...a].sort((x, y) => x - y)[Math.ceil(a.length / 2) - 1];
const LEFT_OUT = ['ferry2-belongings', 'evacuate-emergency', 'pa-test'];
const gap = (c) => Math.round(10 * (c.kept.whisper.young - c.kept.whisper.loss));
const chosen = json('public/explore/index.json').clips.filter((c) => !LEFT_OUT.includes(c.id)).sort((a, b) => gap(b) - gap(a) || (a.id < b.id ? -1 : 1)).slice(0, 14);
const all = json(join(MEDIA, 'SOURCES.json')), sources = Array.isArray(all) ? all : all.clips;
const KIND = [
  [/^ferry/, 'Ferry', 'A real safety message, recorded on the Staten Island Ferry in New York.', 'Your ferry is making an announcement.'],
  [/^starflyte/, 'Ferry', 'A real safety message, recorded on the ferry Starflyte in Auckland.', 'Your ferry is making an announcement.'],
  [/^stena/, 'Ferry', 'A real safety message, recorded on a Stena Line ferry in Belfast.', 'Your ferry is making an announcement.'],
  [/^flight/, 'Plane', 'A real cabin announcement, recorded on a flight from Delhi to Guwahati.', 'Your plane is making an announcement.'],
  [/^evacuate/, 'Building alarm', 'A real evacuation message, recorded in a university building in Singapore.', 'Your building is making an announcement.'],
];

const entries = [];
for (const c of chosen) {
  const src = sources.find((s) => s.id === c.id), { pairs, words, draws } = json(`evidence/listens/paired/${c.id}.json`);
  const lost = (who) => pairs.map((p) => sum(p[who].lost)), loss = lost('loss'), shown = pairs[loss.indexOf(lower(loss))];
  const dir = `public/samples/${c.id}`, fits = () => {
    if (!['result.json', 'before.wav', 'normal.wav'].every((f) => existsSync(join(dir, f)))) return 'not made';
    const r = json(join(dir, 'result.json')), same = (k, l) => r.words.length === words.length && r.words.every((w, i) => +w[k].lost === l.lost[i]) && r.heard[k] === l.text;
    return r.settings.seed !== shown.seed ? `seed ${r.settings.seed}, not ${shown.seed}` : !same('before', shown.loss) ? 'the hearing-loss listen differs from the saved one' : !same('normal', shown.young) ? 'the young listen differs from the saved one' : '';
  };
  let wrong = fits();
  if (wrong === 'not made' || wrong.startsWith('seed')) {
    execFileSync('node', ['scripts/precompute.mjs', join(MEDIA, 'clips', `${c.id}.wav`), c.id, src.words, '--seed', String(shown.seed), '--out', WORK], { stdio: ['ignore', 'ignore', 'inherit'] });
    mkdirSync(dir, { recursive: true });
    for (const f of ['result.json', 'before.wav', 'normal.wav']) copyFileSync(join(WORK, c.id, f), join(dir, f));
    wrong = fits();
  }
  console.log(`${c.id.padEnd(22)} seed ${String(shown.seed).padStart(2)}  lost ${sum(shown.loss.lost)} and ${sum(shown.young.lost)} of ${words.length}  ${wrong ? `PROBLEM: ${wrong}` : 'matches the saved listens'}`);
  const per = (who) => words.map((_, i) => sum(pairs.map((p) => p[who].lost[i]))), [, title, where, line] = KIND.find(([r]) => r.test(c.id));
  entries.push({
    id: c.id, title, where, credit: src.title, by: src.creator, page: src.page_url, licence: src.licence, licenceUrl: src.licence_url,
    listens: { draws, shown: shown.seed, loss: per('loss'), young: per('young'), middleLoss: lower(loss), middleYoung: lower(lost('young')), nearlyAll: loss.filter((x) => words.length - x <= 1).length }, line,
  });
}
writeFileSync('evidence/question/more-index.json', `${JSON.stringify(entries, null, 1)}\n`);
