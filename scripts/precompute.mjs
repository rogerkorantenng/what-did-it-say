#!/usr/bin/env node
// Makes public/samples/<id>/ with the same engine code the browser runs.
//   node scripts/precompute.mjs clip.wav my-id ["The words that are said"] [--hearing quarter70s] [--room busy] [--seed 1]
// Needs ffmpeg, and the models: set WP_MODELS to a folder holding base/ and second-small/, or leave it unset to fetch Whisper from Hugging Face.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { analyseWith } from '../src/engine/analyse.js';
import { loadSecond, loadWhisper } from '../src/engine/models.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values: opt, positionals: [file, id, transcript] } = parseArgs({ allowPositionals: true, options: {
  hearing: { type: 'string', default: 'quarter70s' }, room: { type: 'string', default: 'busy' }, seed: { type: 'string', default: '1' },
  out: { type: 'string', default: join(root, 'public/samples') }, 'no-second': { type: 'boolean', default: false },
} });
if (!file || !/^[a-z0-9-]+$/.test(id ?? '')) { console.error('Usage: node scripts/precompute.mjs <wav or mp3> <id> ["transcript"] [--hearing H] [--room R]'); process.exit(2); }

export function readSound(path) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}
// The page plays these from 16-bit files, so the models listen to the 16-bit version too.
const sixteen = (x) => Float32Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))) / 32768);
function wav(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32768))), 44 + i * 2));
  return b;
}

const folder = process.env.WP_MODELS;
const transformers = await import('@huggingface/transformers');
if (folder) { transformers.env.allowRemoteModels = false; transformers.env.localModelPath = resolve(folder) + '/'; }
const whisper = await loadWhisper(transformers, folder ? { id: 'base' } : {});
let second = null;
if (!opt['no-second'] && folder && existsSync(join(folder, 'second-small/model.int8.onnx'))) {
  const { default: node } = await import('onnxruntime-node');
  second = await loadSecond(node, readFileSync(join(folder, 'second-small/model.int8.onnx')), readFileSync(join(folder, 'second-small/tokens.txt'), 'utf8'));
}
const started = performance.now();
const { result, audio } = await analyseWith({ whisper, second }, readSound(file), { hearing: opt.hearing, room: opt.room, seed: Number(opt.seed), transcript, saveAs: sixteen });
const dir = join(opt.out, id);
mkdirSync(dir, { recursive: true });
for (const [name, samples] of Object.entries(audio)) writeFileSync(join(dir, `${name}.wav`), wav(samples));
writeFileSync(join(dir, 'result.json'), JSON.stringify(result));
const lost = (k) => result.words.filter((w) => w[k].lost).length;
console.log(JSON.stringify({ id, words: result.words.length, lostNormal: lost('normal'), lostBefore: lost('before'), lostAfter: lost('after'), heard: result.heard, second: result.second, notes: result.notes, checks: result.checks, seconds: Math.round((performance.now() - started) / 100) / 10 }, null, 1));
process.exit(0);
