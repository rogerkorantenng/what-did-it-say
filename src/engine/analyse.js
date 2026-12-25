// One recording in, one Result out. The same code runs in the browser worker and in scripts/precompute.mjs.
import { hearThree, peak, rms } from './hear.js';
import { liftWithInfo } from './lift.js';
import { audible } from './audible.js';
import { alignDetailed, splitWords } from './align.js';

export const RATE = 16000, MAX_SECONDS = 29;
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
// A speech model that guesses can guess a swear word. The page shows what it wrote, but not that.
const polite = (t) => t && t.replace(/\b(?:fuck|shit|cunt|bitch)\w*/gi, (m) => m[0] + '*'.repeat(m.length - 1));
const verdicts = (words, text) => alignDetailed(words, text).words.map(({ lost, heardAs }) => ({ lost, heardAs: polite(heardAs) }));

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
 * What was said, for the visitor to check before anything is measured against it.
 * @returns {Promise<{text, words: [{word, start, end}], unsure: boolean, clear}>} text is '' when no speech was found, or
 * when the model made something up or got stuck. `clear` goes back into analyseWith, to save hearing the recording twice.
 */
export async function transcribeWith(models, samples, onStage = () => {}) {
  checkSound(samples);
  onStage('listening', { step: 1, steps: 1, detail: 'the recording as it is' });
  const clear = await models.whisper(samples, { times: true }), timed = clear.invented || clear.looped ? [] : heardWords(clear);
  return { text: timed.map((w) => w.word).join(' '), words: timed.map(({ word, start, end }) => ({ word, start: round(start), end: round(end) })), unsure: !timed.length || clear.sure < UNSURE, clear };
}
/**
 * Mean log probability per token below which the reading is marked unsure. On our 32 announcement clips, every reading
 * above this missed at most 1 of the written words; most of those below it missed 3 or more.
 */
export const UNSURE = -0.5;
const heardWords = (clear) => (clear.words ?? []).filter((w) => splitWords(w.word).length);

/**
 * @param models {whisper, second?}: functions from loadWhisper and loadSecond (second may be null)
 * @param options.lift false: no raised treble and no second model, only the room without and with the hearing loss
 * @param options.transcript the words that were said; `source` says who vouches for them ('typed' or 'confirmed')
 * @param options.clear from transcribeWith, if it has already run on these samples
 * @param options.saveAs what storing the sound does to it, so the models hear what is played back from a file
 * @returns {Promise<{result, audio: {original, normal, before, lifted?, after?}}>}
 */
export async function analyseWith(models, samples, { hearing = 'quarter70s', room = 'busy', seed = 1, transcript, source = 'typed', lift = true, clear, saveAs = (x) => x } = {}, onStage = () => {}) {
  checkSound(samples);
  const seconds = samples.length / RATE, settings = { hearing, room, seed }, notes = [], second = lift && models.second ? models.second : null;
  const total = (clear ? 0 : 1) + (lift ? 3 : 2) + (second ? 3 : 0); let step = 0;
  const stage = async (name, detail) => { onStage(name, { step: ++step, steps: total, detail }); await new Promise((r) => setTimeout(r)); };

  if (!clear) { await stage('listening', 'the recording as it is'); clear = await models.whisper(samples, { times: true }); }
  const typed = splitWords(transcript ?? ''), timed = heardWords(clear);
  if (!typed.length && (clear.invented || !timed.length)) throw new ClipError('No speech was found in that clip. Try one where the voice is clearer, or type the words yourself.');
  if (!typed.length && clear.looped) throw new ClipError('The speech model got stuck repeating itself on that clip. Type the words yourself and try again.');
  const ref = typed.length ? typed : timed.map((w) => w.word);
  if (typed.length) {
    const agree = alignDetailed(ref, clear.text).words.filter((w) => !w.lost).length / ref.length;
    if (agree < 0.5) notes.push('The typed words and the recording do not seem to match, so the lost words may be wrong.');
  }
  const times = timing(ref, clear.invented || clear.looped || !timed.length ? [{ word: '\u0000', start: 0, end: seconds }] : timed, seconds);

  let raised = null;
  if (lift) {
    onStage('lifting', { step, steps: total });
    raised = liftWithInfo(samples);
    if (raised.loudnessChange < -0.5) notes.push(`The copy with raised treble is ${Math.abs(raised.loudnessChange).toFixed(1)} dB quieter, because making it equally loud would have pushed its peaks above the original's.`);
  }
  const sounds = Object.fromEntries(Object.entries(hearThree(samples, raised?.samples, settings)).filter(([, x]) => x).map(([k, x]) => [k, saveAs(x)]));
  const strip = { before: pack(audible(samples, { ...settings, noiseFrom: samples })), ...(raised ? { after: pack(audible(raised.samples, { ...settings, noiseFrom: samples })) } : {}) };

  const said = {}, verdict = {};
  for (const [key, detail] of [['normal', 'the same room, without the hearing loss'], ['before', 'as it might be heard'], ['after', 'as it might be heard, treble raised']]) {
    if (!sounds[key]) continue;
    await stage('listening', detail);
    said[key] = await models.whisper(sounds[key]);
    verdict[key] = verdicts(ref, said[key].text);
  }
  let texts = null; const opinion = {};
  if (second) {
    texts = {};
    for (const [key, sound] of [['clear', samples], ['before', sounds.before], ['after', sounds.after]]) { await stage('checking', key); texts[key] = (await second(sound)).text; opinion[key] = verdicts(ref, texts[key]); }
  }
  const each = (o, i) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v[i]]));
  const result = {
    transcript: ref.join(' '), transcriptSource: typed.length ? source : 'model',
    words: ref.map((word, i) => ({ word, start: round(times[i].start), end: round(times[i].end), ...each(verdict, i), ...(lift ? { second: second && each(opinion, i) } : {}) })),
    heard: { clear: clear.text, ...Object.fromEntries(Object.entries(said).map(([k, r]) => [k, r.text])) }, ...(lift ? { second: texts } : {}),
    settings, seconds: round(seconds), strip, ...(raised ? { lift: { loudnessChange: raised.loudnessChange } } : {}), notes,
    checks: Object.fromEntries(Object.entries({ clear, ...said }).map(([k, r]) => [k, { noSpeech: round(r.lead, 3), meanLogProb: round(r.sure), looped: r.looped, invented: r.invented, ...(r.looped || r.invented ? { raw: r.raw } : {}) }])),
  };
  return { result, audio: { original: samples, ...(raised ? { lifted: raised.samples } : {}), ...sounds } };
}
