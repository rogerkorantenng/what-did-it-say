// One sound at a time. Every version goes through the same fixed gain, so none can play louder than another by accident.
const GAIN = .8;
let ctx, now = null;

export async function toBuffer(src) {
  ctx ??= new AudioContext();
  if (src instanceof Float32Array) {
    const b = ctx.createBuffer(1, src.length, 16000); b.copyToChannel(src, 0); return b;
  }
  const r = await fetch(src);
  if (!r.ok) throw new Error('The recording did not load. Check your connection and try again.');
  return ctx.decodeAudioData(await r.arrayBuffer());
}

export function stop() { if (now) { const n = now; now = null; n.node.onended = null; try { n.node.stop(); } catch {} cancelAnimationFrame(n.raf); n.done(false); } }
export const playing = () => now?.key ?? null;

export async function play(buffer, { key = '', from = 0, to = buffer.duration, tick } = {}) {
  stop();
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') await ctx.resume();
  const node = ctx.createBufferSource(), gain = ctx.createGain();
  node.buffer = buffer;
  const start = Math.max(0, from), end = Math.min(buffer.duration, to), t0 = ctx.currentTime + .03;
  gain.gain.setValueAtTime(0, t0); gain.gain.linearRampToValueAtTime(GAIN, t0 + .02);
  gain.gain.setValueAtTime(GAIN, Math.max(t0 + .02, t0 + end - start - .03)); gain.gain.linearRampToValueAtTime(0, t0 + end - start);
  node.connect(gain).connect(ctx.destination);
  node.start(t0, start, end - start);
  return new Promise(done => {
    const me = now = { key, node, done, raf: 0 };
    const loop = () => { if (now !== me) return; tick?.(Math.min(end, Math.max(start, start + ctx.currentTime - t0)), buffer.duration); me.raf = requestAnimationFrame(loop); };
    loop();
    node.onended = () => { if (now !== me) return; now = null; cancelAnimationFrame(me.raf); done(true); };
  });
}
