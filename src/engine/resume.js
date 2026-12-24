// A fetch for big files on weak connections. It notices a connection that drops or just hangs,
// asks again, and carries on from the byte it had reached.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BUSY = new Set([408, 425, 429, 500, 502, 503, 504]);

/**
 * @param get the real fetch
 * @param stall ms without a byte before a connection counts as hung
 * @param patience ms without a single new byte before giving up
 * @param pause ms before the first new try; later ones wait longer, up to ten times this
 * @param onState called with (url, 'flowing' | 'waiting' | 'over')
 */
export function steadyFetch(get = globalThis.fetch.bind(globalThis), { stall = 20000, patience = 150000, pause = 1000, onState = () => {} } = {}) {
  const partial = new Map(); // url -> what had arrived when we gave up, for the next call

  return async (url, init = {}) => {
    const key = String(url?.url ?? url), headers = new Headers(init.headers);
    let ctl, reader, heard = Date.now(), tries = 0, over = false;
    const state = (s) => { if (!over) { over = s === 'over'; onState(key, s); } };
    /** Waits for `job`, or cuts the connection when nothing comes. */
    const timed = async (job) => {
      let t;
      const mine = ctl, hung = new Promise((_, no) => { t = setTimeout(() => { no(new TypeError('The connection stalled')); mine.abort(); }, stall); });
      try { return await Promise.race([job, hung]); } finally { clearTimeout(t); }
    };
    const ask = (from) => {
      ctl = new AbortController();
      init.signal?.addEventListener('abort', () => ctl.abort(init.signal.reason), { once: true });
      const h = new Headers(headers);
      if (from) h.set('range', `bytes=${from}-`);
      return timed(get(url, { ...init, headers: h, signal: ctl.signal }));
    };
    /** Before a new try. Throws `why` when it is time to stop. */
    const rest = async (why) => {
      const left = patience - (Date.now() - heard);
      if (left <= 0 || init.signal?.aborted) { state('over'); throw why; }
      state('waiting');
      await wait(Math.min(left, pause * Math.min(++tries, 10)));
    };

    const whole = (init.method ?? 'GET').toUpperCase() === 'GET' && !headers.has('range');
    const kept = whole ? partial.get(key) : undefined;
    partial.delete(key);
    let first = kept?.first;
    while (!first) {
      try { first = await ask(0); if (BUSY.has(first.status) && Date.now() - heard < patience) { const r = first; first = null; r.body?.cancel().catch(() => {}); throw new TypeError(`HTTP ${r.status}`); } }
      catch (e) { await rest(e); }
    }
    const total = Number(first.headers.get('content-length'));
    if (!whole || first.status !== 200 || !first.body || !total || first.headers.get('content-encoding')) { state('over'); return first; }

    const chunks = kept?.chunks ?? []; // kept so that a failed download is not thrown away
    let at = kept?.at ?? 0, replay = 0, skip = 0;
    if (!kept) reader = first.body.getReader();
    const body = new ReadableStream({
      async pull(out) {
        if (kept && replay < chunks.length && replay < kept.count) { out.enqueue(chunks[replay++]); return; }
        for (;;) {
          try {
            if (at >= total) { state('over'); chunks.length = 0; out.close(); return; }
            if (!reader) {
              const r = await ask(at);
              if (r.status === 206 && r.headers.get('content-range')?.startsWith(`bytes ${at}-`)) skip = 0;
              else if (r.status === 200) skip = at; // the server cannot resume: read again and drop what we have
              else { r.body?.cancel().catch(() => {}); throw new TypeError(`HTTP ${r.status}`); }
              reader = r.body.getReader();
            }
            const { done, value } = await timed(reader.read());
            if (done) throw new TypeError('The download ended early');
            if (skip >= value.length) { skip -= value.length; continue; }
            const fresh = skip ? value.subarray(skip) : value;
            skip = 0; at += fresh.length; heard = Date.now(); tries = 0;
            chunks.push(fresh); state('flowing'); out.enqueue(fresh);
            return;
          } catch (e) {
            reader?.cancel().catch(() => {}); reader = null;
            try { await rest(e); }
            catch (last) { if (at) partial.set(key, { first, chunks, at, count: chunks.length }); out.error(last); return; }
          }
        }
      },
      cancel(why) { state('over'); chunks.length = 0; ctl?.abort(why); return reader?.cancel(why).catch(() => {}); },
    });
    return new Response(body, { status: 200, headers: first.headers });
  };
}
