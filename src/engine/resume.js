// A fetch that survives a dropped connection: it asks again, and carries on from the byte it had reached.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param get the real fetch  @param tries how many times in a row to fail without receiving anything new */
export function steadyFetch(get = globalThis.fetch.bind(globalThis), { tries = 6, pause = 1000 } = {}) {
  const again = async (url, init, signal) => {
    for (let i = 1; ; i++) {
      try { return await get(url, init); }
      catch (e) { if (i >= tries || signal?.aborted) throw e; await wait(pause * Math.min(i, 5)); }
    }
  };
  return async (url, init = {}) => {
    const first = await again(url, init, init.signal), headers = new Headers(init.headers);
    const total = Number(first.headers.get('content-length'));
    const plain = (init.method ?? 'GET').toUpperCase() === 'GET' && first.status === 200 && first.body && total && !headers.has('range') && !first.headers.get('content-encoding');
    if (!plain) return first;
    let reader = first.body.getReader(), at = 0, failed = 0;
    const body = new ReadableStream({
      async pull(out) {
        for (;;) {
          try {
            const { done, value } = await reader.read();
            if (!done) { at += value.length; failed = 0; out.enqueue(value); return; }
            if (at >= total) { out.close(); return; }
            throw new TypeError('The download ended early');
          } catch (e) {
            if (++failed > tries || init.signal?.aborted) { out.error(e); return; }
            await wait(pause * failed);
            try {
              const more = new Headers(headers); more.set('range', `bytes=${at}-`);
              const r = await get(url, { ...init, headers: more });
              if (r.status === 206 && r.headers.get('content-range')?.startsWith(`bytes ${at}-`)) reader = r.body.getReader();
              else if (r.status === 200) { // the server cannot resume: start over and skip what we have
                reader = r.body.getReader();
                for (let skip = at; skip > 0;) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  if (value.length > skip) { at += value.length - skip; failed = 0; out.enqueue(value.subarray(skip)); return; }
                  skip -= value.length;
                }
              }
            } catch { /* still down: the old reader fails again and we come back here */ }
          }
        }
      },
      cancel(why) { return reader.cancel(why); },
    });
    return new Response(body, { status: 200, headers: first.headers });
  };
}
