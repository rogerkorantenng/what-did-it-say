#!/usr/bin/env node
// The same noise with and without the simulated hearing loss, 20 times. Rules: evidence/listens/OPENING-RULE.md
//   WP_MODELS=/path node scripts/paired-listens.mjs clip-id [clip-id ...]      writes evidence/listens/paired/<id>.json
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as transformers from '@huggingface/transformers';
import { align, splitWords } from '../src/engine/align.js';
import { hearThree } from '../src/engine/hear.js';
import { lift } from '../src/engine/lift.js';
import { loadWhisper } from '../src/engine/models.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'evidence/listens/paired'), DRAWS = 20;
const read = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'));
const sources = read('media/SOURCES.json'), clips = Array.isArray(sources) ? sources : sources.clips;
const sixteen = (x) => Float32Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))) / 32768); // as saved in a wav

transformers.env.allowRemoteModels = false;
transformers.env.localModelPath = resolve(process.env.WP_MODELS) + '/';
const whisper = await loadWhisper(transformers, { id: 'base' });
mkdirSync(out, { recursive: true });
for (const id of process.argv.slice(2)) {
  if (existsSync(join(out, `${id}.json`))) { console.log(id, 'already done'); continue; }
  const words = splitWords(clips.find((c) => c.id === id).words);
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(root, 'media/clips', `${id}.wav`), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const samples = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), raised = lift(samples), pairs = [];
  const hearOne = async (sound) => {
    const got = await whisper(sixteen(sound)), text = got.invented ? '' : got.text;
    return { text, lost: align(words, splitWords(text)).map((w) => (w.lost ? 1 : 0)) };
  };
  for (let seed = 1; seed <= DRAWS; seed++) {
    const s = hearThree(samples, raised, { hearing: 'quarter70s', room: 'busy', seed });
    pairs.push({ seed, young: await hearOne(s.normal), loss: await hearOne(s.before) });
  }
  writeFileSync(join(out, `${id}.json`), JSON.stringify({ id, settings: { young: 'young', loss: 'quarter70s', room: 'busy' }, draws: DRAWS, words, pairs }, null, 1));
  console.log(id, 'done');
}
process.exit(0);
