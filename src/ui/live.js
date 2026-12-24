// Thin line between the page and the speech worker. Stopping ends the worker, so nothing keeps running.
export { decode } from '../engine/decode.js';
let worker = null;

function ask(message, answer, onStage) {
  worker ??= new Worker(new URL('../worker.js', import.meta.url), { type: 'module' });
  const w = worker; let reject;
  const done = new Promise((yes, no) => {
    reject = no;
    w.onmessage = ({ data }) => {
      if (data.type === 'stage') onStage?.(data);
      else if (data.type === answer) yes(data);
      else if (data.type === 'error') no(new Error(data.message));
    };
    w.onerror = () => { if (worker === w) worker = null; no(new Error('The speech model could not start in this browser. Try a recent Chrome, Edge, Firefox or Safari.')); };
    w.postMessage(message);
  });
  return { done, cancel() { w.terminate(); if (worker === w) worker = null; reject(new DOMException('Stopped', 'AbortError')); } };
}

/** Step one: what the model reads in the recording. `done` gives {text, words, unsure}; text is '' when it found no speech. */
export const startTranscribe = (samples, onStage) => ask({ type: 'transcribe', samples }, 'transcribed', onStage);

/** Step two, only with wording the visitor has checked: settings is {hearing, room, transcript}. `done` gives {result, audio}. */
export const startAnalysis = (samples, { transcript, ...settings }, onStage) => ask({ type: 'analyse', samples, settings, transcript }, 'done', onStage);
