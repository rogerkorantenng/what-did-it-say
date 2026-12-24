// The strip: where speech energy sits in time and pitch, and how much of it clears the
// room noise and the hearing threshold. Uses the same numbers as hear().
import { RATE, stft, playbackGain, roomNoise, thresholdPower } from './hear.js';

export const ROWS = 10;
const LOW = 200, HIGH = 7000, FRAMES = 10, BIN = RATE / 512; // 10 frames of 8 ms = 80 ms
const RATIO = (HIGH / LOW) ** (1 / (ROWS - 1));
/** `level` runs from 0 at 15 dB SPL to 1 at 65 dB SPL in the cell, with the original played at 65 dB SPL. */
export const LEVEL_FLOOR_DB = 15, LEVEL_TOP_DB = 65;
/** `heard` runs from 0 at the louder of noise and threshold to 1 at this many dB above it. */
export const CLEAR_DB = 15;

export const centres = Array.from({ length: ROWS }, (_, r) => Math.round(LOW * RATIO ** r));

// Share of each STFT bin that falls in each row.
const shares = Array.from({ length: ROWS }, (_, r) => {
  const c = LOW * RATIO ** r, lo = c / Math.sqrt(RATIO), hi = Math.min(RATE / 2, c * Math.sqrt(RATIO)), out = [];
  for (let k = 0; k <= 256; k++) {
    const w = (Math.min(hi, (k + 0.5) * BIN) - Math.max(lo, (k - 0.5) * BIN)) / BIN;
    if (w > 0) out.push([k, w]);
  }
  return out;
});
const CLAMP = (v) => Math.min(1, Math.max(0, v));
const db = (p) => 10 * Math.log10(p + 1e-20);
// Bin power summed over a band, to mean-square pressure: both halves of the spectrum, and the window's spread.
const TO_POWER = 2 / 1.5;

function spectrogram(x, gain) {
  const S = stft(Float64Array.from(x, (v) => v * gain));
  return { cols: S.cols, power: (c, k) => S.re[c][k] ** 2 + S.im[c][k] ** 2 };
}

export function audible(samples, { hearing = 'quarter70s', room = 'busy', noiseFrom = samples, seed = 1 } = {}) {
  const gain = playbackGain(noiseFrom), S = spectrogram(samples, gain), threshold = thresholdPower(hearing);
  const noise = roomNoise(noiseFrom, room, seed), N = noise && spectrogram(noise, gain);
  const cols = Math.ceil(samples.length / (FRAMES * 128));
  const level = new Float32Array(cols * ROWS), heard = new Float32Array(cols * ROWS);
  shares.forEach((bins, r) => {
    let floor = 0, room = 0;
    for (const [k, w] of bins) {
      floor += w * threshold[k];
      if (N) { let p = 0; for (let c = 0; c < N.cols; c++) p += N.power(c, k); room += w * p / N.cols; }
    }
    const mask = db(Math.max(floor, room) * TO_POWER);
    for (let c = 0; c < cols; c++) {
      let p = 0, n = 0;
      for (let f = c * FRAMES; f < Math.min((c + 1) * FRAMES, S.cols); f++, n++) for (const [k, w] of bins) p += w * S.power(f, k);
      const cell = db(p / Math.max(1, n) * TO_POWER);
      level[r * cols + c] = CLAMP((cell + 94 - LEVEL_FLOOR_DB) / (LEVEL_TOP_DB - LEVEL_FLOOR_DB));
      heard[r * cols + c] = CLAMP((cell - mask) / CLEAR_DB);
    }
  });
  return { cols, rows: ROWS, secondsPerCol: FRAMES * 128 / RATE, hz: centres, level, heard };
}
