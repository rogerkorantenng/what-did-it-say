// One sound at a time, and every version at the same loudness, so changing from one to another is never a shock.
// The simulated loss is added noise, which would otherwise play about 20 dB louder than the young-hearing version.
import { levelFor } from './level.js';
const levels = new WeakMap();
const gainFor = b => { if (!levels.has(b)) levels.set(b, levelFor(b.getChannelData(0), b.sampleRate)); return levels.get(b); };
let ctx, now = null, held = false, turn = 0;
// A press on Listen before this script had loaded has already opened the sound: see index.html.
const context = () => ctx ??= window.early?.sound ?? new AudioContext();

/** Call during the press that starts a sound, before anything is waited for: some browsers refuse it later. */
export function wake() { if (!held && context().state !== 'running') ctx.resume().catch(() => {}); }

/** While the microphone is recording nothing may play, or it would end up in the recording. */
export function hold(on) { held = on; if (on) stop(); }

export async function toBuffer(src) {
  context();
  if (src instanceof Float32Array) {
    // Resampled here, as a file is, so that its loudness is measured on the sound that will be heard.
    const out = new OfflineAudioContext(1, Math.ceil(src.length * ctx.sampleRate / 16000), ctx.sampleRate), b = out.createBuffer(1, src.length, 16000), n = out.createBufferSource();
    b.copyToChannel(src, 0); n.buffer = b; n.connect(out.destination); n.start(); return out.startRendering();
  }
  const r = await fetch(src);
  if (!r.ok) throw new Error('The recording did not load. Check your connection and try again.');
  return ctx.decodeAudioData(await r.arrayBuffer());
}

export function stop() { turn++; if (now) { const n = now; now = null; n.node.onended = null; try { n.node.stop(); } catch {} cancelAnimationFrame(n.raf); n.done(false); } }
export const playing = () => now?.key ?? null;

/** Gives true at the end, false if it was stopped, and null if the browser would not play without another press. */
export async function play(buffer, { key = '', from = 0, to = buffer.duration, tick } = {}) {
  stop();
  if (held) return false;
  const mine = turn; context();
  // A browser that refuses may never answer, so this waits two seconds at most.
  if (ctx.state !== 'running') { await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 2000))]); if (mine !== turn) return false; if (ctx.state !== 'running') return null; }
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
