// Treble lift: 0 dB up to 1 kHz, rising to +12 dB at 2 kHz and above. Same loudness, same peak limit.
import { fft, ifft } from './fft.js';
import { RATE, peak } from './hear.js';

export const LIFT_DB = 12;

// ITU-R BS.1770 K-weighting, worked out for our sample rate from the analogue prototypes.
function biquads(rate) {
  const shelf = () => {
    const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
    const K = Math.tan(Math.PI * f0 / rate), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  };
  const pass = () => {
    const f0 = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan(Math.PI * f0 / rate), a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  };
  return [shelf(), pass()];
}

/** Integrated loudness in LUFS (BS.1770 gating). Clips under 0.4 s are measured whole. */
export function loudness(x, rate = RATE) {
  let y = Float64Array.from(x);
  for (const [b0, b1, b2, a1, a2] of biquads(rate)) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = y[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
    }
  }
  const block = Math.round(0.4 * rate), step = Math.round(0.1 * rate), power = [];
  const mean = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += y[i] * y[i]; return s / Math.max(1, b - a); };
  if (y.length < block) power.push(mean(0, y.length));
  else for (let i = 0; i + block <= y.length; i += step) power.push(mean(i, i + block));
  const lufs = (p) => -0.691 + 10 * Math.log10(p + 1e-20);
  const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const loud = power.filter((p) => lufs(p) > -70);
  if (!loud.length) return lufs(avg(power));
  const gate = lufs(avg(loud)) - 10;
  return lufs(avg(loud.filter((p) => lufs(p) > gate)));
}

/** The treble curve alone, no level matching. Same as the Python version. */
export function treble(samples) {
  const n = samples.length, re = Float64Array.from(samples), im = new Float64Array(n);
  fft(re, im);
  for (let k = 0; k < n; k++) {
    const f = Math.min(k, n - k) * RATE / n;
    const g = 10 ** (Math.min(1, Math.max(0, Math.log2(Math.max(f, 1) / 1000))) * LIFT_DB / 20);
    re[k] *= g; im[k] *= g;
  }
  ifft(re, im);
  return re;
}

/** Lifted copy plus how much quieter it had to be (dB, 0 or negative) to stay under the original's peak. */
export function liftWithInfo(samples) {
  const top = peak(samples);
  if (!top) return { samples: new Float32Array(samples.length), loudnessChange: 0 };
  const ref = Float64Array.from(samples, (v) => v / top), y = treble(ref); // full scale, so the -70 gate cannot depend on recording level
  const want = loudness(ref);
  let g = 1;
  for (let i = 0; i < 3; i++) g *= 10 ** ((want - loudness(y.map((v) => v * g))) / 20);
  g = Math.min(g, 0.99999 / peak(y));
  const out = Float32Array.from(y, (v) => v * g * top);
  return { samples: out, loudnessChange: Math.min(0, Math.round((loudness(out.map((v) => v / top)) - want) * 100) / 100) };
}

export const lift = (samples) => liftWithInfo(samples).samples;
