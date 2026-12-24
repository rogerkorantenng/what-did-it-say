// The whole analysis, off the page. In: {type:'analyse', samples, settings}. Out: {type:'stage'|'done'|'error'}.
// The recording stays in this worker. Only the speech models are fetched.
import * as transformers from '@huggingface/transformers';
import * as ort from 'onnxruntime-web/webgpu';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
// WebAssembly only. On the one graphics chip we tried, WebGPU took twice as long with these 8-bit models.
import { analyseWith, checkSound, ClipError } from './engine/analyse.js';
import { loadSecond, loadWhisper, SECOND, WHISPER } from './engine/models.js';
import { steadyFetch } from './engine/resume.js';

// VITE_MODEL_BASE: a folder with base/ and second-small/ in it, for local tests or our own hosting. Unset: Hugging Face.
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

async function fetchKept(url, onBytes) {
  const kept = await caches?.open('which-platform-models').catch(() => null);
  let r = await kept?.match(url);
  const fresh = !r;
  if (fresh) r = await get(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const chunks = []; let n = 0;
  for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); onBytes(n += value.length); }
  const all = new Uint8Array(n); let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  if (fresh) await kept?.put(url, new Response(all)).catch(() => {}); // storage full: fetch again next time
  return all;
}

let loading = null;
function load() {
  return loading ??= (async () => {
    const got = {}, total = WHISPER.bytes + SECOND.bytes;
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
    const from = BASE ? BASE + 'second-small/' : SECOND.url;
    const [model, tokens] = [await fetchKept(from + 'model.int8.onnx', (n) => tell('second', n)), await fetchKept(from + 'tokens.txt', () => {})];
    const second = await loadSecond(ort, model, new TextDecoder().decode(tokens));
    return { whisper, second, loadMs: Math.round(performance.now() - t0) };
  })().catch((e) => { loading = null; throw e; }).finally(() => { progress = null; });
}

self.onmessage = async ({ data }) => {
  if (data.type !== 'analyse') return;
  try {
    checkSound(data.samples); // before 100 MB of models are fetched for nothing
    let models;
    try { models = await load(); }
    catch (e) { console.error(e); throw new ClipError('The speech models could not be fetched. Check the connection and try again.'); }
    const t0 = performance.now(), marks = [];
    const { result, audio } = await analyseWith(models, data.samples, data.settings, (stage, more) => { marks.push([stage, Math.round(performance.now() - t0)]); post('stage', { stage, ...more }); });
    result.timing = { threads: ort.env.wasm.numThreads, loadMs: models.loadMs, totalMs: Math.round(performance.now() - t0), marks };
    post('done', { result, audio }, Object.values(audio).map((a) => a.buffer));
  } catch (e) {
    if (!(e instanceof ClipError)) console.error(e);
    post('error', { message: e instanceof ClipError ? e.message : 'The speech model stopped part way. Try a shorter clip, or close other tabs and try again.' });
  }
};
