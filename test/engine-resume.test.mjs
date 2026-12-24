import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { steadyFetch } from '../src/engine/resume.js';

const file = Uint8Array.from({ length: 300000 }, (_, i) => (i * 31 + (i >> 8)) & 255);
const FAST = { stall: 60, patience: 400, pause: 5 };
const bytes = async (r) => new Uint8Array(await r.arrayBuffer());

/**
 * A pretend fetch. `plan` lists what each request does; the last entry repeats.
 * {send: n}: deliver n bytes, then 'drop' or 'hang'. {send: Infinity}: all of it. {down: true}: no answer. {mute: true}: never answers. {status}.
 */
function pretend(plan, { ranges = true, size = 9000 } = {}) {
  const asked = [];
  const get = async (url, { headers, signal } = {}) => {
    const step = plan[Math.min(asked.length, plan.length - 1)], from = ranges ? Number(/bytes=(\d+)-/.exec(new Headers(headers).get('range'))?.[1] ?? 0) : 0;
    asked.push(from);
    const cut = new Promise((_, no) => signal?.addEventListener('abort', () => no(new DOMException('cut', 'AbortError')), { once: true }));
    cut.catch(() => {});
    if (step.down) throw new TypeError('Failed to fetch');
    if (step.mute) return cut;
    if (step.status) return new Response('no', { status: step.status });
    let at = from; const end = Math.min(file.length, from + step.send);
    const body = new ReadableStream({ async pull(c) {
      if (at < end) { const n = Math.min(size, end - at); c.enqueue(file.slice(at, at + n)); at += n; return; }
      if (at === file.length) { c.close(); return; }
      if (step.then === 'hang') { await cut.catch((e) => c.error(e)); return; }
      c.error(new TypeError('network error'));
    } });
    return new Response(body, { status: from ? 206 : 200, headers: { 'content-length': file.length - from, ...(from ? { 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` } : {}) } });
  };
  return { get, asked };
}
const run = (plan, options, more) => { const p = pretend(plan, options), states = []; return { ...p, states, fetch: steadyFetch(p.get, { ...FAST, onState: (u, s) => { if (states.at(-1) !== s) states.push(s); }, ...more }) }; };

test('a clean download is untouched', async () => {
  const t = run([{ send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0]);
  assert.deepEqual(t.states, ['flowing', 'over']);
});

test('drops: carries on from the byte it reached, and says when it is waiting', async () => {
  const t = run([{ send: 90000 }, { send: 50000 }, { down: true }, { send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 90000, 140000, 140000]);
  assert.deepEqual(t.states, ['flowing', 'waiting', 'flowing', 'waiting', 'flowing', 'over']);
});

test('stalls: a connection that hangs is cut and resumed', async () => {
  const t = run([{ send: 90000, then: 'hang' }, { send: 9000, then: 'hang' }, { send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 90000, 99000]);
});

test('stalls: a first request that is never answered is asked again', async () => {
  const t = run([{ mute: true }, { mute: true }, { send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.equal(t.asked.length, 3);
});

test('stalls: a resume request that is never answered is asked again', async () => {
  const t = run([{ send: 90000 }, { mute: true }, { send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 90000, 90000]);
});

test('a server that ignores Range is read again from the start, with nothing doubled', async () => {
  const t = run([{ send: 100000 }, { send: 40000 }, { send: 170000 }, { send: Infinity }], { ranges: false, size: 7000 });
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 0, 0, 0]);
});

test('a busy server is asked again, a missing file is passed on', async () => {
  const t = run([{ status: 503 }, { send: 90000 }, { status: 429 }, { send: Infinity }]);
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  const gone = run([{ status: 404 }]);
  assert.equal((await gone.fetch('m')).status, 404);
  assert.equal(gone.asked.length, 1);
});

test('final failure: gives up only after the full patience, and the next call resumes the partial file', async () => {
  const plan = [{ send: 120000 }, { down: true }], t = run(plan), t0 = Date.now();
  await assert.rejects(async () => bytes(await t.fetch('m')), /Failed to fetch|network error/);
  assert.ok(Date.now() - t0 >= FAST.patience - 5, `gave up after ${Date.now() - t0} ms`);
  assert.ok(t.asked.length > 5);
  assert.equal(t.states.at(-1), 'over');
  plan[1] = { send: Infinity }; t.asked.length = 1; // the connection is back
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 120000]);
});

test('two failures in a row still keep every byte, once each', async () => {
  const plan = [{ send: 60000 }, { send: 30000 }, { down: true }], t = run(plan);
  await assert.rejects(async () => bytes(await t.fetch('m')));
  await assert.rejects(async () => bytes(await t.fetch('m')));
  plan[2] = { send: Infinity };
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.equal(t.asked.at(-1), 90000);
});

test('new bytes reset the patience', async () => {
  const t = run([{ send: 30000, then: 'hang' }], undefined, { patience: 200 }); // ten connections, each hanging after 30000 bytes
  assert.deepEqual(await bytes(await t.fetch('m')), file);
});

test('a reader that stops early closes the connection and leaves nothing behind', async () => {
  const t = run([{ send: Infinity }]), r = await t.fetch('m');
  const reader = r.body.getReader(); await reader.read(); await reader.cancel();
  assert.equal(t.states.at(-1), 'over');
  assert.deepEqual(await bytes(await t.fetch('m')), file);
  assert.deepEqual(t.asked, [0, 0]);
});

test('a request that already asks for a range is passed through', async () => {
  const t = run([{ send: Infinity }]), r = await t.fetch('m', { headers: { range: 'bytes=100-' } });
  assert.equal(r.status, 206);
});

test('over a real connection that keeps being cut', async () => {
  const asked = [];
  const s = http.createServer((q, r) => {
    const from = Number(/bytes=(\d+)-/.exec(q.headers.range)?.[1] ?? 0); asked.push(from);
    r.writeHead(from ? 206 : 200, { 'content-length': file.length - from, ...(from ? { 'content-range': `bytes ${from}-${file.length - 1}/${file.length}` } : {}) });
    if (asked.length <= 5) r.write(file.subarray(from, from + 40000), () => setTimeout(() => r.destroy(), 20)); else r.end(file.subarray(from));
  });
  await new Promise((y) => s.listen(0, y));
  try { assert.deepEqual(await bytes(await steadyFetch(undefined, { ...FAST, patience: 3000 })(`http://localhost:${s.address().port}/m`)), file); } finally { s.closeAllConnections(); s.close(); }
  assert.equal(asked.length, 6);
});
