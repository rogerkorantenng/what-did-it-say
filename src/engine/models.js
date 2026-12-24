// The two speech models. Both run on ONNX Runtime's WebAssembly build, in the browser and in Node.
import { features, MELS } from './fbank.js';

export const WHISPER = {
  name: 'Whisper base.en (OpenAI), 8-bit', id: 'onnx-community/whisper-base.en_timestamped', revision: 'fa239a41836c3305f6beec180e5940f3823ff5b8',
  licence: 'Apache-2.0', bytes: 23159173 + 53712196 + 2405679,
};
export const SECOND = {
  name: 'Conformer-CTC small, English (NVIDIA NeMo), 8-bit', id: 'stt_en_conformer_ctc_small', licence: 'CC BY 4.0', bytes: 27419471,
  url: 'https://huggingface.co/branchkit/nemo-ctc-en-conformer-small-onnx/resolve/4b77ce39fd7da7f1c6ea3418f97c20a4306b2145/',
};
const NO_SPEECH = 50361; // <|nospeech|> in the English-only Whisper vocabulary

// What Whisper is known to write when there is no speech at all.
const INVENTED = /^(you|bye|thank you|thank you very much|thank you for watching|thanks for watching|thanks|so|okay|oh|the end|please subscribe|subtitles by .*|i'm sorry)( (you|bye|thank you))*$/;

/** Collapse a phrase that repeats four or more times in a row. */
export function unloop(text, seconds) {
  const w = text.trim().split(/\s+/).filter(Boolean), key = w.map((x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  if (w.length < 8 || w.length / Math.max(0.5, seconds) < 4.5) return { text: text.trim(), looped: false }; // a real speaker can say it four times
  const out = []; let looped = false;
  for (let i = 0; i < w.length;) {
    let done = false;
    for (let n = 1; n <= 12 && i + 4 * n <= w.length; n++) {
      let k = 1;
      while (i + (k + 1) * n <= w.length && key.slice(i, i + n).every((x, j) => x === key[i + k * n + j])) k++;
      if (k >= 4) {
        out.push(...w.slice(i, i + n)); i += k * n; looped = done = true;
        let t = 0; while (i < w.length && t < n && key[i] === key[i - n]) { i++; t++; } // the cut-off tail of the loop
        break;
      }
    }
    if (!done) out.push(w[i++]);
  }
  return { text: out.join(' '), looped };
}

/** Is this output made up? `lead`: probability of "no speech"; `sure`: mean log probability of the words. */
export function isInvented({ text, lead, sure }) {
  const plain = text.toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)|[♪*]/g, ' ').replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return true;
  if (lead > 0.6 && sure < -1) return true;           // the rule in OpenAI's own decoder
  return INVENTED.test(plain) && (lead > 0.1 || sure < -0.8);
}

function logProb(data, at, size, token) {
  let max = -Infinity;
  for (let i = at; i < at + size; i++) if (data[i] > max) max = data[i];
  let s = 0;
  for (let i = at; i < at + size; i++) s += Math.exp(data[i] - max);
  return data[at + token] - max - Math.log(s);
}

/**
 * @param transformers the @huggingface/transformers module, with env already set
 * @returns {(samples, {times}) => Promise<{text, words?, lead, sure, looped, invented}>}
 */
export async function loadWhisper(transformers, { id = WHISPER.id, revision, device, onProgress } = {}) {
  const pipe = await transformers.pipeline('automatic-speech-recognition', id, {
    dtype: 'q8', ...(revision ? { revision } : {}), ...(device ? { device } : {}),
    progress_callback: (p) => { if (p.status === 'progress') onProgress?.(p.file, p.loaded, p.total); },
  });
  let lead = null;
  const forward = pipe.model.forward.bind(pipe.model);
  pipe.model.forward = async (inputs) => {
    const out = await forward(inputs);
    if (lead === null) { const l = out.logits.to('float32'); lead = Math.exp(logProb(l.data, 0, l.dims.at(-1), NO_SPEECH)); }
    return out;
  };
  const listen = async (samples, { times = false } = {}) => {
    const seconds = samples.length / 16000, scores = [];
    let last = null;
    lead = null;
    const watch = (ids, logits) => {
      if (last) scores.push(logProb(last, 0, last.length, Number(ids[0].at(-1))));
      last = Float32Array.from(logits.data);
      return logits;
    };
    // Greedy. One 30 second window. The token limit is far above any real speaking rate and only stops loops.
    const out = await pipe(samples, { max_new_tokens: Math.min(400, Math.ceil(seconds * 12) + 24), logits_processor: [watch], ...(times ? { return_timestamps: 'word' } : {}) });
    const sure = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const { text, looped } = unloop(out.text, seconds);
    const invented = isInvented({ text, lead, sure });
    return { text: invented ? '' : text, raw: out.text.trim(), words: times ? out.chunks.map((c) => ({ word: c.text.trim(), start: c.timestamp[0], end: c.timestamp[1] ?? seconds })) : undefined, lead, sure, looped, invented };
  };
  listen.close = () => pipe.dispose();
  return listen;
}

/** @param ort the onnxruntime-web module @param model bytes @param tokens the text of tokens.txt */
export async function loadSecond(ort, model, tokens) {
  const names = [];
  for (const line of tokens.split('\n')) { const at = line.lastIndexOf(' '); if (at > 0) names[Number(line.slice(at + 1))] = line.slice(0, at); }
  const blank = names.indexOf('<blk>');
  const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const listen = async (samples) => {
    const { data, frames } = features(samples), [audio, length] = session.inputNames;
    const out = await session.run({ [audio]: new ort.Tensor('float32', data, [1, MELS, frames]), [length]: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1]) });
    const p = out[session.outputNames[0]], [, steps, size] = p.dims;
    let text = '', before = -1;
    for (let t = 0; t < steps; t++) {
      let best = 0;
      for (let k = 1; k < size; k++) if (p.data[t * size + k] > p.data[t * size + best]) best = k;
      if (best !== blank && best !== before) text += names[best];
      before = best;
    }
    return { text: text.replace(/\u2581/g, ' ').trim() };
  };
  listen.close = () => session.release();
  return listen;
}
