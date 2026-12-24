// Thin line between the page and the speech worker. Stopping ends the worker, so nothing keeps running.
export { decode } from '../engine/decode.js';
let worker = null;

export function startAnalysis(samples, settings, onStage) {
  worker ??= new Worker(new URL('../worker.js', import.meta.url), { type: 'module' });
  const w = worker; let reject;
  const done = new Promise((yes, no) => {
    reject = no;
    w.onmessage = ({ data }) => {
      if (data.type === 'stage') onStage(data);
      else if (data.type === 'done') yes(data);
      else if (data.type === 'error') no(new Error(data.message));
    };
    w.onerror = () => { worker = null; no(new Error('The speech model could not start in this browser. Try a recent Chrome, Edge, Firefox or Safari.')); };
    w.postMessage({ type: 'analyse', samples, settings });
  });
  return { done, cancel() { w.terminate(); worker = null; reject(new DOMException('Stopped', 'AbortError')); } };
}
