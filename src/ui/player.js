// One sound at a time, and every version at the same loudness, so changing from one to another is never a shock.
// The simulated loss is added noise, which would otherwise play about 20 dB louder than the young-hearing version.
import { levelFor } from './level.js';
const levels = new WeakMap();
const gainFor = b => { if (!levels.has(b)) levels.set(b, levelFor(b.getChannelData(0), b.sampleRate)); return levels.get(b); };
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
  const GAIN = gainFor(buffer), node = ctx.createBufferSource(), gain = ctx.createGain();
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
