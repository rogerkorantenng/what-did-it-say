import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { levelFor, TARGET } from '../src/ui/level.js';
import { loudness } from '../src/engine/lift.js';

const read = f => { const b = readFileSync(f); return Float32Array.from({ length: (b.length - 44) / 2 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768); };
const root = new URL('../public/samples/', import.meta.url);

test('both versions of every sample play at the same loudness', () => {
  let n = 0;
  for (const id of readdirSync(root)) {
    if (!existsSync(new URL(`${id}/normal.wav`, root))) continue;
    const at = ['before', 'normal'].map(v => { const x = read(new URL(`${id}/${v}.wav`, root)), g = levelFor(x, 16000); let p = 0; const y = x.map(s => { p = Math.max(p, Math.abs(s * g)); return s * g; }); assert.ok(p <= .9001, `${id} ${v} peak ${p}`); return loudness(y); });
    assert.ok(Math.abs(at[0] - at[1]) < 1, `${id}: ${at.map(v => v.toFixed(1)).join(' against ')} LUFS`);
    assert.ok(Math.max(...at) < TARGET + .1);
    n++;
  }
  assert.ok(n >= 2);
});
test('silence stays silent', () => assert.equal(levelFor(new Float32Array(16000), 16000), 0));
