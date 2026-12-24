import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { steadyFetch } from '../src/engine/resume.js';

const file = Uint8Array.from({ length: 300000 }, (_, i) => (i * 31 + (i >> 8)) & 255);

/** Serves `file`, hanging up after `cut` bytes on each of the first `drops` requests. */
async function flaky({ drops, cut, ranges = true, status = 200 }, use) {
  const asked = [];
  const s = http.createServer((q, r) => {
    const from = ranges ? Number(/bytes=(\d+)-/.exec(q.headers.range)?.[1] ?? 0) : 0;
    asked.push(from);
    if (status !== 200) { r.writeHead(status); r.end('no'); return; }
    r.writeHead(from ? 206 : 200, { 'content-length': file.length - from, ...(from ? { 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` } : {}) });
    if (asked.length <= drops) r.write(file.subarray(from, from + cut), () => setTimeout(() => r.destroy(), 20));
    else r.end(file.subarray(from));
  });
  await new Promise((y) => s.listen(0, y));
  try { return await use(`http://localhost:${s.address().port}/m`, asked); } finally { s.closeAllConnections(); s.close(); }
}
const get = steadyFetch(undefined, { tries: 4, pause: 5 });
const bytes = async (r) => new Uint8Array(await r.arrayBuffer());

test('a clean download is untouched', () => flaky({ drops: 0, cut: 0 }, async (url, asked) => {
  assert.deepEqual(await bytes(await get(url)), file);
  assert.deepEqual(asked, [0]);
}));

test('a dropped download carries on where it stopped', () => flaky({ drops: 5, cut: 40000 }, async (url, asked) => {
  assert.deepEqual(await bytes(await get(url)), file);
  assert.equal(asked.length, 6);
  for (let i = 1; i < asked.length; i++) assert.ok(asked[i] > asked[i - 1], 'each try starts further on');
}));

test('a server that cannot resume is read again from the start, with nothing doubled', () => flaky({ drops: 2, cut: 70000, ranges: false }, async (url) => {
  assert.deepEqual(await bytes(await get(url)), file);
}));

test('it gives up when nothing more arrives', () => flaky({ drops: 99, cut: 0 }, async (url) => {
  await assert.rejects(async () => bytes(await get(url)));
}));

test('nobody there: tries a few times, then fails', async () => {
  let n = 0;
  await assert.rejects(steadyFetch(async () => { n++; throw new TypeError('Failed to fetch'); }, { tries: 3, pause: 1 })('http://x/'), /Failed to fetch/);
  assert.equal(n, 3);
});

test('an error page is passed on as it is', () => flaky({ drops: 0, cut: 0, status: 404 }, async (url) => assert.equal((await get(url)).status, 404)));
