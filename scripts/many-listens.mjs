#!/usr/bin/env node
// One listen is a sample, not a measurement: a hard clip can come out differently when the noise changes slightly.
// This plays a clip through the simulation many times, each with a new draw of the same noise, and counts how often each word is lost.
//   WP_MODELS=/path node scripts/many-listens.mjs clip.wav my-id "The words that are said" [--draws 20] [--out evidence/listens]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as transformers from '@huggingface/transformers';
import { align, splitWords } from '../src/engine/align.js';
import { hearPair } from '../src/engine/hear.js';
import { lift } from '../src/engine/lift.js';
import { loadWhisper } from '../src/engine/models.js';

const { values: opt, positionals: [file, id, transcript] } = parseArgs({ allowPositionals: true, options: {
  draws: { type: 'string', default: '20' }, out: { type: 'string', default: 'evidence/listens' },
  hearing: { type: 'string', default: 'quarter70s' }, room: { type: 'string', default: 'busy' },
} });
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
const samples = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const sixteen = (x) => Float32Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))) / 32768); // as saved in a wav

transformers.env.allowRemoteModels = false;
transformers.env.localModelPath = resolve(process.env.WP_MODELS) + '/';
const whisper = await loadWhisper(transformers, { id: 'base' });
const words = splitWords(transcript), raised = lift(samples), draws = Number(opt.draws), listens = [];
for (let seed = 1; seed <= draws; seed++) {
  const { before } = hearPair(samples, raised, { hearing: opt.hearing, room: opt.room, seed });
  const got = await whisper(sixteen(before));
  const text = got.invented ? '' : got.text;
  listens.push({ seed, text, lost: align(words, text.split(/\s+/).filter(Boolean)).map((w) => (w.lost ? 1 : 0)) });
}
const lostIn = words.map((_, i) => listens.reduce((s, l) => s + l.lost[i], 0));
mkdirSync(opt.out, { recursive: true });
writeFileSync(join(opt.out, `${id}.json`), JSON.stringify({ id, settings: { hearing: opt.hearing, room: opt.room }, draws, words, lostIn, listens }, null, 1));
console.log(id, 'words lost per listen:', listens.map((l) => l.lost.reduce((a, b) => a + b, 0)).join(' '), 'of', words.length);
console.log(words.map((w, i) => `${w}:${lostIn[i]}`).join(' '));
for (const l of listens) console.log(' ', l.seed, l.text);
process.exit(0);
