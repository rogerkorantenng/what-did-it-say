// One recording in, one Result out. The same code runs in the browser worker and in scripts/precompute.mjs.
import { hearPair, peak, rms } from './hear.js';
import { liftWithInfo } from './lift.js';
import { audible } from './audible.js';
import { alignDetailed, splitWords } from './align.js';

export const RATE = 16000, MAX_SECONDS = 20;
export class ClipError extends Error {}

/** Throws a plain-English ClipError when there is nothing to work with. */
export function checkSound(samples) {
  const seconds = samples.length / RATE;
  if (seconds < 0.8) throw new ClipError('That clip is too short. Use at least one second of speech.');
  if (seconds > MAX_SECONDS + 0.5) throw new ClipError(`That clip is ${Math.round(seconds)} seconds long. The limit is ${MAX_SECONDS} seconds.`);
  let loud = 0;
  for (let i = 0; i < samples.length; i += 800) loud = Math.max(loud, rms(samples.subarray(i, i + 800)));
  if (!(loud > 0.001) || !Number.isFinite(peak(samples))) throw new ClipError('That clip is silent, or almost silent. Check the microphone, or try another file.');
}

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const pack = ({ cols, rows, secondsPerCol, hz, level, heard }) => ({ cols, rows, secondsPerCol, hz, level: Array.from(level, (v) => round(v)), heard: Array.from(heard, (v) => round(v)) });
const verdicts = (words, text) => alignDetailed(words, text).words.map(({ lost, heardAs }) => ({ lost, heardAs }));

/** Start and end for every reference word, from Whisper's word times on the clear recording. */
function timing(ref, timed, seconds) {
  const links = alignDetailed(ref, timed.map((w) => w.word)).links;
  const at = (x) => { const w = timed[Math.min(timed.length - 1, Math.floor(x))]; return w.start + (w.end - w.start) * Math.min(1, x - Math.floor(x)); };
  const out = links.map((l) => l && { start: at(l[0]), end: Number.isInteger(l[1]) ? timed[l[1] - 1].end : at(l[1]) });
  for (let i = 0; i < out.length; i++) {
    if (out[i]) continue;
    let j = i; while (j < out.length && !out[j]) j++;
    const a = i ? out[i - 1].end : 0, b = out[j]?.start ?? seconds, step = Math.max(0, b - a) / (j - i);
    for (let k = i; k < j; k++) out[k] = { start: a + step * (k - i), end: a + step * (k - i + 1), guessed: true };
  }
  return out;
}

/**
 * @param models {whisper, second?}: functions from loadWhisper and loadSecond (second may be null)
 * @param saveAs what storing the sound does to it, so the models hear what is played back from a file
 * @returns {Promise<{result, audio: {original, lifted, before, after}}>}
 */
export async function analyseWith(models, samples, { hearing = 'quarter70s', room = 'busy', seed = 1, transcript, saveAs = (x) => x } = {}, onStage = () => {}) {
  checkSound(samples);
  const seconds = samples.length / RATE, settings = { hearing, room, seed }, notes = [];
  const total = models.second ? 6 : 3; let step = 0;
  const stage = async (name, detail) => { onStage(name, { step: ++step, steps: total, detail }); await new Promise((r) => setTimeout(r)); };

  await stage('listening', 'the recording as it is');
  const clear = await models.whisper(samples, { times: true });
  const typed = splitWords(transcript ?? '');
  const timed = (clear.words ?? []).filter((w) => splitWords(w.word).length);
  if (!typed.length && (clear.invented || !timed.length)) throw new ClipError('No speech was found in that clip. Try one where the voice is clearer, or type the words yourself.');
  if (!typed.length && clear.looped) throw new ClipError('The speech model got stuck repeating itself on that clip. Type the words yourself and try again.');
  const ref = typed.length ? typed : timed.map((w) => w.word);
  if (typed.length) {
    const agree = alignDetailed(ref, clear.text).words.filter((w) => !w.lost).length / ref.length;
    if (agree < 0.5) notes.push('The typed words and the recording do not seem to match, so the lost words may be wrong.');
  }
  const times = timing(ref, clear.invented || clear.looped || !timed.length ? [{ word: '\u0000', start: 0, end: seconds }] : timed, seconds);

  onStage('lifting', { step, steps: total });
  const { samples: lifted, loudnessChange } = liftWithInfo(samples), pair = hearPair(samples, lifted, settings);
  const before = saveAs(pair.before), after = saveAs(pair.after);
  if (loudnessChange < -0.5) notes.push(`The copy with raised treble is ${Math.abs(loudnessChange).toFixed(1)} dB quieter, because making it equally loud would have pushed its peaks above the original's.`);
  const strip = { before: pack(audible(samples, { ...settings, noiseFrom: samples })), after: pack(audible(lifted, { ...settings, noiseFrom: samples })) };

  await stage('listening', 'as it might be heard');
  const one = await models.whisper(before);
  await stage('listening', 'as it might be heard, lifted');
  const two = await models.whisper(after);
  let second = null;
  if (models.second) {
    second = {};
    for (const [key, sound] of [['clear', samples], ['before', before], ['after', after]]) { await stage('checking', key); second[key] = (await models.second(sound)).text; }
  }
  const v = { before: verdicts(ref, one.text), after: verdicts(ref, two.text) };
  const s = second && { clear: verdicts(ref, second.clear), before: verdicts(ref, second.before), after: verdicts(ref, second.after) };
  const result = {
    transcript: ref.join(' '), transcriptSource: typed.length ? 'typed' : 'model',
    words: ref.map((word, i) => ({
      word, start: round(times[i].start), end: round(times[i].end), before: v.before[i], after: v.after[i],
      second: s && { clear: s.clear[i], before: s.before[i], after: s.after[i] },
    })),
    heard: { clear: clear.text, before: one.text, after: two.text }, second,
    settings, seconds: round(seconds), strip, lift: { loudnessChange }, notes,
    checks: Object.fromEntries(Object.entries({ clear, before: one, after: two }).map(([k, r]) => [k, { noSpeech: round(r.lead, 3), meanLogProb: round(r.sure), looped: r.looped, invented: r.invented, ...(r.looped || r.invented ? { raw: r.raw } : {}) }])),
  };
  return { result, audio: { original: samples, lifted, before, after } };
}
