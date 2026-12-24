// Stands in for onnxruntime-node, so that scripts run in Node on the same WebAssembly runtime the browser uses.
// It also keeps a 200 MB native package out of the install.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { dirname } from 'node:path';
import * as ort from 'onnxruntime-web';
export * from 'onnxruntime-web';

const dist = pathToFileURL(dirname(createRequire(import.meta.url).resolve('onnxruntime-web')) + '/').href;
export const InferenceSession = {
  create(model, options = {}) {
    ort.env.wasm.wasmBinary = undefined;
    ort.env.wasm.wasmPaths = { mjs: dist + 'ort-wasm-simd-threaded.mjs', wasm: dist + 'ort-wasm-simd-threaded.wasm' };
    ort.env.wasm.proxy = false;
    ort.env.wasm.numThreads = Number(process.env.ORT_THREADS || 4);
    return ort.InferenceSession.create(model, { ...options, executionProviders: ['wasm'] });
  },
};
export const listSupportedBackends = () => [{ name: 'cpu', bundled: true }];
export default { ...ort, InferenceSession, listSupportedBackends };
