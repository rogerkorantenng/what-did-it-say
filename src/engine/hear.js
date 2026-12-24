// Approximate hearing loss and room noise. A port of our Python listening simulation.
//
// Levels: the recording is played at 65 dB SPL (its own RMS level). Room noise has the
// long-term spectrum of the recording. The hearing threshold is added as a noise floor, so
// anything softer than the listener's threshold in a band is buried.
import { fft, ifft } from './fft.js';

export const RATE = 16000;
export const SPEECH_DB = 65;
const NFFT = 512, HOP = 128, BINS = NFFT / 2 + 1;

/** Hearing thresholds, dB HL, better ear of one person at that rank in NHANES. */
export const AUDIO_HZ = [500, 1000, 2000, 3000, 4000, 6000, 8000];
export const HEARING = {
  young: { label: 'typical young hearing (0 dB loss, the reference threshold)', loss: [0, 0, 0, 0, 0, 0, 0] },
  typical60s: { label: '60-69, median', loss: [10, 15, 15, 20, 30, 50, 65] },
  typical70s: { label: '70 and over, median', loss: [25, 25, 30, 25, 15, 40, 60] },
  quarter70s: { label: '70 and over, 75th percentile', loss: [25, 30, 35, 55, 45, 55, 75] },
};
/** Speech level minus noise level, dB. null: no added noise. */
export const ROOMS = { quiet: null, busy: 6, packed: 0 };

// Hearing threshold of a young adult, free field, dB SPL (approximate, ISO 226 / 389-7).
const REF_HZ = [125, 250, 500, 1000, 2000, 3000, 4000, 6000, 8000];
const REF_DB = [22.1, 11.4, 4.4, 2.4, -1.3, -5.8, -5.4, 4.3, 12.6];

function interpLog(f, xs, ys) {
  const x = Math.log2(Math.max(f, 100));
  if (x <= Math.log2(xs[0])) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    const b = Math.log2(xs[i]);
    if (x <= b) { const a = Math.log2(xs[i - 1]); return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - a) / (b - a); }
  }
  return ys[ys.length - 1];
}

/** Seeded normal random numbers (mulberry32, Box-Muller). */
export function gaussian(seed) {
  let a = (Math.imul(seed | 0, 0x9E3779B1) ^ 0x5bd1e995) >>> 0;
  const u = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  const g = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    const r = Math.sqrt(-2 * Math.log(1 - u())), t = 2 * Math.PI * u();
    spare = r * Math.sin(t);
    return r * Math.cos(t);
  };
  g.uniform = u;
  return g;
}

export function rms(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length)); }
export function peak(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }

/** Gain that puts this recording at 65 dB SPL, where RMS 1 is 94 dB SPL. */
export const playbackGain = (x) => 10 ** ((SPEECH_DB - 94) / 20) / Math.sqrt(rms(x) ** 2 + 1e-12);

const WIN = new Float64Array(NFFT); let WSUM = 0, WSQ = 0;
for (let i = 0; i < NFFT; i++) { WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NFFT); WSUM += WIN[i]; WSQ += WIN[i] * WIN[i]; }

/** Same frames and scaling as scipy.signal.stft(nperseg=512, noverlap=384). */
export function stft(x) {
  const padded = x.length + NFFT;
  const cols = 1 + Math.ceil((padded - NFFT) / HOP);
  const re = [], im = [];
  for (let c = 0; c < cols; c++) {
    const r = new Float64Array(NFFT), q = new Float64Array(NFFT), at = c * HOP - NFFT / 2;
    for (let i = 0; i < NFFT; i++) { const j = at + i; if (j >= 0 && j < x.length) r[i] = x[j] * WIN[i] / WSUM; }
    fft(r, q);
    re.push(r.subarray(0, BINS)); im.push(q.subarray(0, BINS));
  }
  return { re, im, cols };
}

function istft({ re, im, cols }, length) {
  const out = new Float64Array(length), norm = new Float64Array(length);
  const r = new Float64Array(NFFT), q = new Float64Array(NFFT);
  for (let c = 0; c < cols; c++) {
    for (let k = 0; k < BINS; k++) { r[k] = re[c][k]; q[k] = im[c][k]; }
    q[0] = 0; q[BINS - 1] = 0;
    for (let k = 1; k < BINS - 1; k++) { r[NFFT - k] = r[k]; q[NFFT - k] = -q[k]; }
    ifft(r, q);
    const at = c * HOP - NFFT / 2;
    for (let i = 0; i < NFFT; i++) { const j = at + i; if (j >= 0 && j < length) { out[j] += r[i] * WIN[i] * WSUM; norm[j] += WIN[i] * WIN[i]; } }
  }
  for (let i = 0; i < length; i++) if (norm[i] > 1e-10) out[i] /= norm[i];
  return out;
}

/** Expected power of the threshold noise in each STFT bin, for a hearing setting. */
export function thresholdPower(hearing) {
  const loss = (HEARING[hearing] ?? fail('hearing', hearing)).loss;
  const p = new Float64Array(BINS), width = RATE / NFFT;
  const perUnit = WSQ / (WSUM * WSUM);       // bin power of white noise with variance 1
  for (let k = 0; k < BINS; k++) {
    const f = k * width;
    const thr = interpLog(f, REF_HZ, REF_DB) + interpLog(f, AUDIO_HZ, loss);
    const erb = 24.7 * (4.37 * f / 1000 + 1); // threshold is for a tone: spread it over one critical band
    p[k] = perUnit * BINS * 10 ** ((thr - 94) / 10) * width / erb;
  }
  return p;
}
function fail(what, v) { throw new Error(`Unknown ${what} setting: ${v}`); }

let last = {}; // one analysis asks for the same noise four times

/** Room noise with the long-term spectrum of `source` and RMS `snr` dB below it. Null in a quiet room. */
export function roomNoise(source, room, seed = 1) {
  if (!(room in ROOMS)) fail('room', room);
  const snr = ROOMS[room];
  if (snr === null) return null;
  if (last.source?.deref() === source && last.room === room && last.seed === seed) return last.noise;
  const n = source.length, re = Float64Array.from(source), im = new Float64Array(n), rnd = gaussian(seed + 7919).uniform;
  fft(re, im);
  const half = Math.floor(n / 2);
  const r = new Float64Array(n), q = new Float64Array(n);
  for (let k = 1; k <= half; k++) {
    const m = Math.hypot(re[k], im[k]), a = 2 * Math.PI * rnd();
    if (2 * k === n) { r[k] = m * Math.cos(a); continue; }
    r[k] = r[n - k] = m * Math.cos(a); q[k] = m * Math.sin(a); q[n - k] = -q[k];
  }
  ifft(r, q);
  const g = rms(source) * 10 ** (-snr / 20) / (rms(r) || 1);
  for (let i = 0; i < n; i++) r[i] *= g;
  last = { source: new WeakRef(source), room, seed, noise: r };
  return r;
}

/** The sound before the last volume setting. Returns pressure-like units. */
function simulate(samples, { hearing, room, seed, noiseFrom }) {
  const gain = playbackGain(noiseFrom), noise = roomNoise(noiseFrom, room, seed);
  const n = samples.length, x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = gain * (samples[i] + (noise ? noise[i % noise.length] : 0));
  const X = stft(x), rnd = gaussian(seed), white = new Float64Array(n + 2048);
  for (let i = 0; i < white.length; i++) white[i] = rnd();
  const N = stft(white), want = thresholdPower(hearing);
  for (let k = 0; k < BINS; k++) {
    let p = 0;
    for (let c = 0; c < X.cols; c++) p += N.re[c][k] ** 2 + N.im[c][k] ** 2;
    const g = Math.sqrt(want[k] / (p / X.cols));
    for (let c = 0; c < X.cols; c++) { X.re[c][k] += g * N.re[c][k]; X.im[c][k] += g * N.im[c][k]; }
  }
  return istft(X, n);
}

const DEFAULTS = { hearing: 'quarter70s', room: 'busy', seed: 1 };
const scaled = (y, g) => Float32Array.from(y, (v) => v * g);

/**
 * Room noise, then the approximate hearing loss, at peak 0.9.
 * `noiseFrom`: the original recording, when `samples` is a processed copy of it. The playback
 * volume and the room noise then come from the original and are identical for both.
 */
export function hear(samples, options = {}) {
  const o = { ...DEFAULTS, noiseFrom: samples, ...options };
  const y = simulate(samples, o);
  return scaled(y, 0.9 / (peak(y) + 1e-9));
}

/** hearPair, plus the original with typical young hearing: same volume, same room noise, same seed, only the hearing differs. */
export function hearThree(original, lifted, options = {}) {
  const o = { ...DEFAULTS, ...options, noiseFrom: original };
  const a = simulate(original, o), b = lifted && simulate(lifted, o), c = simulate(original, { ...o, hearing: 'young' });
  const g = 0.9 / (Math.max(peak(a), b ? peak(b) : 0, peak(c)) + 1e-9);
  return { before: scaled(a, g), after: b && scaled(b, g), normal: scaled(c, g) };
}

/** Original and lifted through the same room, ear and volume control, so they can be compared by ear. */
export function hearPair(original, lifted, options = {}) {
  const o = { ...DEFAULTS, ...options, noiseFrom: original };
  const a = simulate(original, o), b = simulate(lifted, o);
  const g = 0.9 / (Math.max(peak(a), peak(b)) + 1e-9);
  return { before: scaled(a, g), after: scaled(b, g) };
}
