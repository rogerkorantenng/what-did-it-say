// Log-mel features for the second model (NVIDIA NeMo Conformer CTC), written to give the same
// numbers as the feature extractor in sherpa-onnx, which was used to check it.
import { fft } from './fft.js';

const RATE = 16000, NFFT = 512, WIDTH = 400, SHIFT = 160;
export const MELS = 80;
const EPS = 2 ** -23;

const toMel = (f) => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27);
const toHz = (m) => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);

const FILTERS = Array.from({ length: MELS }, (_, b) => {
  const d = toMel(RATE / 2) / (MELS + 1), lo = toHz(b * d), mid = toHz((b + 1) * d), hi = toHz((b + 2) * d), out = [];
  for (let k = 0; k <= NFFT / 2; k++) {
    const f = k * RATE / NFFT;
    if (f > lo && f < hi) out.push([k, (f <= mid ? (f - lo) / (mid - lo) : (hi - f) / (hi - mid)) * 2 / (hi - lo)]);
  }
  return out;
});
const WINDOW = Float64Array.from({ length: WIDTH }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / WIDTH));

/** @returns {{data: Float32Array, frames: number}} mel-major (80 x frames), each mel band at mean 0, variance 1 */
export function features(x) {
  const frames = Math.floor((x.length + SHIFT / 2) / SHIFT), n = x.length, data = new Float32Array(MELS * frames);
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (let t = 0; t < frames; t++) {
    re.fill(0); im.fill(0);
    const at = t * SHIFT + SHIFT / 2 - WIDTH / 2;
    for (let i = 0; i < WIDTH; i++) {
      let j = at + i;
      while (j < 0 || j >= n) j = j < 0 ? -j - 1 : 2 * n - 1 - j;
      re[i] = x[j];
    }
    for (let i = WIDTH - 1; i > 0; i--) re[i] -= 0.97 * re[i - 1];
    re[0] -= 0.97 * re[0];
    for (let i = 0; i < WIDTH; i++) re[i] *= WINDOW[i];
    fft(re, im);
    FILTERS.forEach((f, b) => {
      let s = 0;
      for (const [k, w] of f) s += w * (re[k] * re[k] + im[k] * im[k]);
      data[b * frames + t] = Math.log(Math.max(s, EPS));
    });
  }
  for (let b = 0; b < MELS; b++) {
    const row = data.subarray(b * frames, (b + 1) * frames);
    let m = 0, q = 0;
    for (const v of row) m += v; m /= frames;
    for (const v of row) q += (v - m) ** 2;
    const s = Math.sqrt(q / frames) + 1e-5;
    for (let t = 0; t < frames; t++) row[t] = (row[t] - m) / s;
  }
  return { data, frames };
}
