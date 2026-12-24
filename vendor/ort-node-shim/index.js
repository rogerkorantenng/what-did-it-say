// Stands in for onnxruntime-node, so that scripts run in Node on the same WebAssembly runtime the browser uses.
// It also keeps a 200 MB native package out of the install.
import * as ort from 'onnxruntime-web';
export * from 'onnxruntime-web';
export const InferenceSession = {
  create: (model, options = {}) => ort.InferenceSession.create(model, { ...options, executionProviders: ['wasm'] }),
};
export const listSupportedBackends = () => [{ name: 'cpu', bundled: true }];
export default { ...ort, InferenceSession, listSupportedBackends };
