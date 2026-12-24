#!/usr/bin/env node
// Listens to the louder and slower versions of every announcement. Rules: evidence/help/RULE.md
//   WP_MODELS=/path ORT_THREADS=2 SHARD=0/3 node scripts/help-listens.mjs whisper|second      writes evidence/help/listens/<judge>/<id>.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { align, splitWords } from '../src/engine/align.js';
import { loadSecond, loadWhisper } from '../src/engine/models.js';
import { OPTIONS, sound } from './help-sounds.mjs';

const judge = process.argv[2], models = resolve(process.env.WP_MODELS), [part, parts] = (process.env.SHARD || '0/1').split('/').map(Number);
let listen;
if (judge === 'whisper') {
  const t = await import('@huggingface/transformers');
  t.env.allowRemoteModels = false; t.env.localModelPath = models + '/';
  const whisper = await loadWhisper(t, { id: 'base' });
  listen = async (x) => { const got = await whisper(x); return got.invented ? '' : got.text; };
} else if (judge === 'second') {
  const { default: ort } = await import('onnxruntime-node'), dir = join(models, 'second-small');
  const second = await loadSecond(ort, readFileSync(join(dir, 'model.int8.onnx')), readFileSync(join(dir, 'tokens.txt'), 'utf8'));
  listen = async (x) => (await second(x)).text;
} else throw new Error('whisper or second?');

const out = `evidence/help/listens/${judge}`; mkdirSync(out, { recursive: true });
const { clips } = JSON.parse(readFileSync('evidence/real-lift/frozen.json', 'utf8'));
for (const c of clips.filter((_, i) => i % parts === part)) {
  const file = `${out}/${c.id}.json`;
  if (existsSync(file)) continue;
  const words = splitWords(c.words), options = {};
  for (const o of OPTIONS) {
    options[o] = [];
    for (let seed = 1; seed <= 20; seed++) { const text = await listen(sound(c, o, seed)); options[o].push({ seed, text, lost: align(words, splitWords(text)).map((w) => +w.lost) }); }
  }
  writeFileSync(file, JSON.stringify({ id: c.id, judge, words, options }));
  console.log(judge, c.id);
}
process.exit(0);
