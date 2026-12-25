import test from 'node:test';
import assert from 'node:assert/strict';
import { fft, ifft } from '../src/engine/fft.js';
import { HEARING, ROOMS, gaussian, hear, hearPair, peak, rms, roomNoise, stft, thresholdPower } from '../src/engine/hear.js';
import { lift, liftWithInfo, loudness, treble } from '../src/engine/lift.js';
import { CLEAR_DB, ROWS, audible } from '../src/engine/audible.js';
import { features } from '../src/engine/fbank.js';
import { isInvented, unloop } from '../src/engine/models.js';
import { analyseWith, checkSound, transcribeWith } from '../src/engine/analyse.js';

const RATE = 16000;
const tone = (f, seconds, a = 0.2) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => a * Math.sin(2 * Math.PI * f * i / RATE));
const mix = (...xs) => xs[0].map((_, i) => xs.reduce((s, x) => s + x[i], 0));
// Something like a voice: harmonics of 120 Hz falling with pitch, switched on and off.
const voice = (seconds = 3) => Float32Array.from({ length: seconds * RATE }, (_, i) => {
  const t = i / RATE; let s = 0;
  for (let h = 1; h < 50; h++) s += Math.sin(2 * Math.PI * 120 * h * t + h * h) / h;
  return 0.1 * s * (0.55 + 0.45 * Math.sin(2 * Math.PI * 3 * t));
});
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not within ${e} of ${b}`);

test('FFT: matches the definition and inverts, for any length', () => {
  for (const n of [8, 60, 97, 512]) {
    const x = Float64Array.from({ length: n }, (_, i) => Math.sin(i * i) + i / n), re = x.slice(), im = new Float64Array(n);
    fft(re, im);
    for (const k of [0, 1, 5, n - 1]) {
      let r = 0, q = 0;
      for (let i = 0; i < n; i++) { r += x[i] * Math.cos(2 * Math.PI * k * i / n); q -= x[i] * Math.sin(2 * Math.PI * k * i / n); }
      near(re[k], r, 1e-8); near(im[k], q, 1e-8);
    }
    ifft(re, im);
    x.forEach((v, i) => near(re[i], v, 1e-10));
  }
});

test('room noise sits at the stated level below the voice, and is repeatable', () => {
  const x = voice();
  for (const [room, snr] of Object.entries(ROOMS)) {
    const n = roomNoise(x, room, 1);
    if (snr === null) assert.equal(n, null); else near(20 * Math.log10(rms(x) / rms(n)), snr, 1e-6);
  }
  assert.deepEqual(roomNoise(x, 'busy', 1), roomNoise(x, 'busy', 1));
  assert.notDeepEqual(roomNoise(x, 'busy', 1), roomNoise(x, 'busy', 2));
});

test('hear: same length, peak 0.9, repeatable, does not depend on the recording level', () => {
  const x = voice(), y = hear(x);
  assert.equal(y.length, x.length);
  near(peak(y), 0.9, 1e-3);
  assert.deepEqual(hear(x), y);
  hear(x.map((v) => v / 8)).forEach((v, i) => near(v, y[i], 2e-3));
  assert.throws(() => hear(x, { hearing: 'nobody' }), /hearing/);
  assert.throws(() => hear(x, { room: 'nowhere' }), /room/);
});

test('hear: a tone under the threshold is buried, one well above it is not', () => {
  // How far the 4 kHz bin stands above its neighbours after the simulation.
  const stands = (y, f) => {
    const S = stft(y), k = Math.round(f / 31.25), p = (j) => { let s = 0; for (let c = 0; c < S.cols; c++) s += S.re[c][j] ** 2 + S.im[c][j] ** 2; return s; };
    return 10 * Math.log10(p(k) / ((p(k - 6) + p(k + 6)) / 2));
  };
  const soft = mix(tone(500, 3, 0.3), tone(4000, 3, 0.003)); // 4 kHz at about 25 dB SPL
  assert.ok(stands(hear(soft, { hearing: 'quarter70s', room: 'quiet' }), 4000) < 2);
  assert.ok(stands(hear(soft, { hearing: 'typical70s', room: 'quiet' }), 4000) > 6);
});

test('hearing settings are the agreed NHANES profiles, and the thresholds follow them', () => {
  assert.deepEqual(HEARING.typical60s.loss, [10, 15, 15, 20, 30, 50, 65]);
  assert.deepEqual(HEARING.typical70s.loss, [25, 25, 30, 25, 15, 40, 60]);
  assert.deepEqual(HEARING.quarter70s.loss, [25, 30, 35, 55, 45, 55, 75]);
  const at = (h, f) => 10 * Math.log10(thresholdPower(h)[Math.round(f / 31.25)]);
  near(at('quarter70s', 3000) - at('typical60s', 3000), 35, 1e-9);
});

test('hearPair: with nothing done to the copy, before and after are the same sound', () => {
  const x = voice(), { before, after } = hearPair(x, x);
  assert.deepEqual(before, after);
});

test('hearPair: the room and the ear are identical for both, so the difference is only the lift', () => {
  const x = voice(), y = lift(x), { before, after } = hearPair(x, y);
  const d = after.map((v, i) => v - before[i]), e = y.map((v, i) => v - x[i]);
  let de = 0; for (let i = 0; i < d.length; i++) de += d[i] * e[i];
  assert.ok(de / (rms(d) * rms(e) * d.length) > 0.9999);
});

test('loudness: the BS.1770 reference tone', () => {
  near(loudness(tone(997, 5, 1), RATE), -3.01, 0.1);
  near(loudness(tone(997, 5, 0.1), RATE), -23.01, 0.1);
});

test('treble curve: 0 dB at 500 Hz, +6 dB at 1.41 kHz, +12 dB at 2 and 6 kHz', () => {
  for (const [f, db] of [[500, 0], [1000, 0], [1000 * Math.SQRT2, 6], [2000, 12], [6000, 12]]) near(20 * Math.log10(rms(treble(tone(f, 2))) / rms(tone(f, 2))), db, 0.05, f);
});

test('lift: equal loudness, never above the original peak, quieter and not clipped when the peak forces it', () => {
  const x = voice(), a = liftWithInfo(x);
  assert.ok(peak(a.samples) <= peak(x));
  near(loudness(a.samples) - loudness(x), a.loudnessChange, 0.02);
  const calm = mix(tone(300, 3, 0.2), tone(3000, 3, 0.01)).map((v, i) => i < 4800 ? v + 0.6 * Math.sin(Math.PI * i / 4800) ** 2 * Math.sin(2 * Math.PI * 200 * i / RATE) : v); // one low swell leaves room under the peak
  near(liftWithInfo(calm).loudnessChange, 0, 0.02);
  const square = Float32Array.from({ length: 2 * RATE }, (_, i) => Math.sign(Math.sin(2 * Math.PI * 700 * i / RATE)) * 0.5); // no room at all
  const b = liftWithInfo(square);
  assert.ok(b.loudnessChange < -0.5);
  assert.ok(peak(b.samples) <= 0.5);
  assert.ok(b.samples.filter((v) => Math.abs(v) > 0.4999).length < 200, 'not flattened at the top');
});

test('lift: does not depend on the recording level, and silence stays silent', () => {
  const x = voice(), a = lift(x), b = lift(x.map((v) => v / 100));
  a.forEach((v, i) => near(b[i] * 100, v, 1e-4));
  assert.equal(peak(lift(new Float32Array(RATE))), 0);
});

test('audible: shape, range, and a loud tone lands in the right row', () => {
  const s = audible(tone(1000, 2), { room: 'quiet' });
  assert.equal(s.rows, ROWS); assert.equal(s.cols, 25); assert.equal(s.secondsPerCol, 0.08);
  assert.equal(s.level.length, s.cols * s.rows); assert.equal(s.heard.length, s.cols * s.rows);
  for (const v of [...s.level, ...s.heard]) assert.ok(v >= 0 && v <= 1);
  const row = s.hz.reduce((best, f, i) => Math.abs(Math.log(f / 1000)) < Math.abs(Math.log(s.hz[best] / 1000)) ? i : best, 0);
  assert.equal(s.heard[row * s.cols + 10], 1);
  assert.equal(s.heard[(row + 3) * s.cols + 10], 0);
});

test('audible: more room noise or more hearing loss never lets more through', () => {
  const x = voice(), sum = (o) => audible(x, o).heard.reduce((a, b) => a + b, 0);
  assert.ok(sum({ room: 'quiet' }) >= sum({ room: 'busy' }) && sum({ room: 'busy' }) > sum({ room: 'packed' }));
  assert.ok(sum({ hearing: 'typical60s', room: 'quiet' }) > sum({ hearing: 'quarter70s', room: 'quiet' }));
  assert.ok(CLEAR_DB === 15);
});

test('audible: level belongs to the recording alone', () => {
  const x = voice();
  assert.deepEqual(audible(x, { room: 'quiet' }).level, audible(x, { room: 'packed', hearing: 'typical60s' }).level);
});

test('features: 80 bands, one frame per 10 ms, each band at mean 0 and variance 1', () => {
  const r0 = gaussian(3), { data, frames } = features(voice(2).map((v) => v + 0.01 * r0()));
  assert.equal(frames, 200); assert.equal(data.length, 80 * 200);
  for (const b of [0, 40, 79]) { const r = data.subarray(b * frames, (b + 1) * frames); near(r.reduce((a, v) => a + v, 0) / frames, 0, 1e-3); near(rms(r), 1, 1e-2); }
});

test('loops are collapsed, real repeats are kept', () => {
  assert.deepEqual(unloop('the gap '.repeat(30), 5), { text: 'the gap', looped: true });
  assert.deepEqual(unloop('Please hold on ' + 'to the rail '.repeat(20) + 'to the', 6), { text: 'Please hold on to the rail', looped: true });
  const real = 'Mind the gap. Mind the gap. Mind the gap. Mind the gap.';
  assert.deepEqual(unloop(real, 8), { text: real, looped: false });
  assert.deepEqual(unloop('', 3), { text: '', looped: false });
});

test('invented text is dropped, real text is kept', () => {
  assert.equal(isInvented({ text: ' Thank you.', lead: 0.7, sure: -0.4 }), true);
  assert.equal(isInvented({ text: '[Music]', lead: 0, sure: 0 }), true);
  assert.equal(isInvented({ text: 'you', lead: 0.3, sure: -1.1 }), true);
  assert.equal(isInvented({ text: 'Thank you.', lead: 0.01, sure: -0.2 }), false);
  assert.equal(isInvented({ text: 'The train is late', lead: 0.5, sure: -0.9 }), false);
  assert.equal(isInvented({ text: 'The train is late', lead: 0.8, sure: -1.4 }), true);
});

test('silent, very short and very long clips get a plain message', () => {
  assert.throws(() => checkSound(new Float32Array(RATE * 5)), /silent/);
  assert.throws(() => checkSound(new Float32Array(RATE * 5).fill(NaN)), /silent/);
  assert.throws(() => checkSound(tone(400, 0.3)), /too short/);
  assert.throws(() => checkSound(tone(400, 32)), /limit is 29/);
  checkSound(tone(400, 29));
});

// A stand-in listener with fixed answers, to test the joining of the pieces without the real models.
const pretend = (answers) => { let i = 0; return async () => ({ lead: 0, sure: -0.1, looped: false, invented: false, raw: '', ...answers[i++] }); };
const clear = { text: 'Platform 15 for Leeds.', words: [['Platform', 0.2, 0.6], ['15', 0.6, 1], ['for', 1, 1.2], ['Leeds.', 1.2, 1.8]].map(([word, start, end]) => ({ word, start, end })) };

const four = [clear, { text: 'platform fifteen for leeds' }, { text: 'platform fifty for' }, { text: 'platform 15 for leeds' }];

test('analyse: joins times, verdicts, normal hearing and the second model', async () => {
  const stages = [];
  const { result, audio } = await analyseWith({ whisper: pretend(four), second: pretend([{ text: 'platform fifteen for leeds' }, { text: 'form' }, { text: 'platform' }]) }, voice(2), {}, (s) => stages.push(s));
  const got = { lost: false, heardAs: null }, gone = { lost: true, heardAs: null };
  assert.deepEqual(result.words[1], { word: '15', start: 0.6, end: 1, normal: got, before: { lost: true, heardAs: 'fifty' }, after: got, second: { clear: got, before: gone, after: gone } });
  assert.equal(result.transcriptSource, 'model');
  assert.deepEqual(result.heard, { clear: clear.text, normal: four[1].text, before: four[2].text, after: four[3].text });
  assert.deepEqual(Object.keys(result.checks), ['clear', 'normal', 'before', 'after']);
  assert.deepEqual(Object.keys(audio).sort(), ['after', 'before', 'lifted', 'normal', 'original']);
  assert.deepEqual(stages, ['listening', 'lifting', 'listening', 'listening', 'listening', 'checking', 'checking', 'checking']);
});

test('analyse: normal hearing differs from "before" only in the ear', async () => {
  const x = voice(2), { audio } = await analyseWith({ whisper: pretend(four) }, x, { hearing: 'young' });
  assert.deepEqual(audio.normal, audio.before);
  const real = await analyseWith({ whisper: pretend(four) }, x);
  assert.notDeepEqual(real.audio.normal, real.audio.before);
});

test('analyse without the lift: two sounds, no trace of the lift or the second model', async () => {
  const never = async () => { throw new Error('the second model must not run'); }, steps = [];
  const { result, audio } = await analyseWith({ whisper: pretend(four), second: never }, voice(2), { lift: false, transcript: 'Platform 15 for Leeds', source: 'confirmed' }, (s, d) => steps.push([s, d.step, d.steps]));
  assert.deepEqual(Object.keys(result.words[1]), ['word', 'start', 'end', 'normal', 'before']);
  assert.equal(result.words[1].before.heardAs, 'fifty');
  assert.deepEqual(Object.keys(result.strip), ['before']);
  for (const k of ['lift', 'second']) assert.ok(!(k in result), k);
  assert.deepEqual(Object.keys(result.heard), ['clear', 'normal', 'before']);
  assert.deepEqual(Object.keys(audio).sort(), ['before', 'normal', 'original']);
  assert.equal(result.transcriptSource, 'confirmed');
  assert.deepEqual(steps, [['listening', 1, 3], ['listening', 2, 3], ['listening', 3, 3]]);
});

test('analyse: a typed transcript is the reference, takes its times from the recording, and a mismatch is noted', async () => {
  const run = (transcript) => analyseWith({ whisper: pretend([clear, { text: '' }, { text: '' }, { text: '' }]) }, voice(2), { transcript }).then((r) => r.result);
  const good = await run('Platform fifteen, for Leeds');
  assert.equal(good.transcriptSource, 'typed');
  assert.deepEqual(good.words.map((w) => [w.start, w.end]), [[0.2, 0.6], [0.6, 1], [1, 1.2], [1.2, 1.8]]);
  assert.ok(good.words.every((w) => w.before.lost) && good.second === null && good.words[0].second === null);
  assert.equal(good.notes.length, 0);
  assert.match((await run('Something else entirely was said here')).notes[0], /do not seem to match/);
});

test('analyse: no speech on the clear recording is an error, not a result', async () => {
  await assert.rejects(analyseWith({ whisper: pretend([{ text: '', words: [], invented: true }]) }, voice(2)), /No speech was found/);
  await assert.rejects(analyseWith({ whisper: pretend([{ ...clear, looped: true }]) }, voice(2)), /stuck repeating/);
});

test('transcribe: the words for the visitor to check, and an empty text when they cannot be trusted', async () => {
  const run = (r) => transcribeWith({ whisper: pretend([r]) }, voice(2));
  const good = await run(clear);
  assert.equal(good.text, 'Platform 15 for Leeds.'); assert.equal(good.unsure, false); assert.deepEqual(good.words, clear.words);
  assert.equal((await run({ ...clear, sure: -0.7 })).unsure, true);
  for (const bad of [{ invented: true }, { looped: true }, { words: [] }]) { const r = await run({ ...clear, ...bad }); assert.equal(r.text, ''); assert.deepEqual(r.words, []); assert.equal(r.unsure, true); }
  await assert.rejects(run.call(null, clear).then(() => transcribeWith({ whisper: pretend([clear]) }, new Float32Array(32000))), /silent/);
});

test('step two reuses step one: the recording is not heard twice, and the times are the same', async () => {
  const x = voice(2), one = await transcribeWith({ whisper: pretend([clear]) }, x);
  const { result } = await analyseWith({ whisper: pretend(four.slice(1)) }, x, { lift: false, clear: one.clear, transcript: 'Platform 50 for Leeds', source: 'confirmed' });
  assert.deepEqual(result.words.map((w) => [w.start, w.end]), [[0.2, 0.6], [0.6, 1], [1, 1.2], [1.2, 1.8]]);
  assert.equal(result.words[1].word, '50');
  assert.equal(result.words[1].normal.heardAs, 'fifteen');
});
