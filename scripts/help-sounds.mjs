// The sounds of evidence/help/RULE.md, as the models hear them: 16-bit, 16 kHz.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { hear } from '../src/engine/hear.js';

export const OPTIONS = ['louder', 'slower'], LOUDER_DB = 6, SPEED = 0.8;
const sixteen = (x) => Float32Array.from(x, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32768))) / 32768), kept = new Map();
function raw(c, filter = []) {
  const key = c.id + filter.join();
  if (!kept.has(key)) {
    if (createHash('sha256').update(readFileSync(c.file)).digest('hex') !== c.sha256) throw new Error(`${c.file} has changed`);
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', c.file, ...filter, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    kept.set(key, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  }
  return kept.get(key);
}
export function sound(c, option, seed) {
  const at = { hearing: 'quarter70s', room: 'busy', seed }, x = raw(c);
  if (option === 'louder') return sixteen(hear(x.map((v) => v * 10 ** (LOUDER_DB / 20)), { ...at, noiseFrom: x })); // volume and noise are set by the original
  if (option === 'slower') return sixteen(hear(raw(c, ['-af', `atempo=${SPEED}`]), at)); // 65 dB again, noise 6 dB below
  if (option === 'as it is') return sixteen(hear(x, at));
  throw new Error(option);
}
