// A visitor's own clip, off the page, in two steps.
// {type:'transcribe', samples} -> {type:'transcribed', text, words, unsure}. The visitor checks the words.
// {type:'analyse', samples, settings, transcript} -> {type:'done', result, audio}. Also sends {type:'stage'} and {type:'error', message}.
// The recording stays in this worker. Only the speech model is fetched.
import * as transformers from '@huggingface/transformers';
import * as ort from 'onnxruntime-web/webgpu';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
// WebAssembly only. On the one graphics chip we tried, WebGPU took twice as long with these 8-bit models.
import { analyseWith, checkSound, ClipError, transcribeWith } from './engine/analyse.js';
import { loadWhisper, WHISPER } from './engine/models.js';
import { steadyFetch } from './engine/resume.js';

// VITE_MODEL_BASE: a folder with base/ in it, for local tests or our own hosting. Unset: Hugging Face.
const BASE = import.meta.env.VITE_MODEL_BASE && new URL(import.meta.env.VITE_MODEL_BASE, self.location.origin).href;

ort.env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href, mjs: new URL(mjs, self.location.href).href };
// Several threads need cross-origin isolation headers. Without them the browser allows one.
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1;
// `flows`: downloads under way, and whether each is waiting to try again. The page is told when none is moving.
const flows = new Map();
let progress = null, stuck = false;
const get = steadyFetch(undefined, { onState(url, state) {
  if (state === 'over') flows.delete(url); else flows.set(url, state);
  const now = flows.size > 0 && [...flows.values()].every((f) => f === 'waiting');
  if (now !== stuck) { stuck = now; progress?.(); }
} });
transformers.env.fetch = get;
transformers.env.allowLocalModels = false;
if (BASE) { transformers.env.remoteHost = BASE; transformers.env.remotePathTemplate = '{model}/'; }

const post = (type, data, move) => self.postMessage({ type, ...data }, move ?? []);

let loading = null;
function load() {
  return loading ??= (async () => {
    const got = {}, total = WHISPER.bytes;
    let last = 0;
    progress = () => post('stage', { stage: 'loading', loaded: Math.min(total, Object.values(got).reduce((a, b) => a + b, 0)), total, ...(stuck ? { retrying: true } : {}) });
    const tell = (file, n) => {
      got[file] = n;
      const now = performance.now();
      if (now - last > 100) { last = now; progress(); }
    };
    progress();
    const t0 = performance.now();
    const whisper = await loadWhisper(transformers, { ...(BASE ? { id: 'base' } : { revision: WHISPER.revision }), device: 'wasm', onProgress: tell });
    return { whisper, loadMs: Math.round(performance.now() - t0) };
  })().catch((e) => { loading = null; throw e; }).finally(() => { progress = null; });
}

let heard = null; // the last recording and what Whisper made of it, so the second step need not listen again
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

self.onmessage = async ({ data }) => {
  if (data.type !== 'transcribe' && data.type !== 'analyse') return;
  try {
    const { samples } = data;
    if (data.type === 'analyse' && !String(data.transcript ?? '').trim()) throw new ClipError('Check the words first, or type what was said.');
    checkSound(samples); // before 80 MB of models are fetched for nothing
    let models;
    try { models = await load(); }
    catch (e) { console.error(e); throw new ClipError('The speech model could not be fetched. Check the connection and try again.'); }
    const t0 = performance.now(), onStage = (stage, more) => post('stage', { stage, ...more });
    const timing = () => ({ threads: ort.env.wasm.numThreads, loadMs: models.loadMs, totalMs: Math.round(performance.now() - t0) });
    if (data.type === 'transcribe') {
      const { clear, ...said } = await transcribeWith(models, samples, onStage);
      heard = { samples, clear };
      post('transcribed', { ...said, timing: timing() });
      return;
    }
    const clear = heard && same(heard.samples, samples) ? heard.clear : undefined;
    const { result, audio } = await analyseWith(models, samples, { ...data.settings, transcript: data.transcript, source: 'confirmed', lift: false, clear }, onStage);
    result.timing = timing();
    post('done', { result, audio });
  } catch (e) {
    if (!(e instanceof ClipError)) console.error(e);
    post('error', { message: e instanceof ClipError ? e.message : 'The speech model stopped part way. Try a shorter clip, or close other tabs and try again.' });
  }
};
