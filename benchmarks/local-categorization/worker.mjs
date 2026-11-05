import { pipeline, env } from './transformers.mjs';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = '/models/';
env.useBrowserCache = false;
env.useWasmCache = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
env.backends.onnx.wasm.wasmPaths = {
  wasm: `${self.location.origin}/runtime/ort-wasm-simd-threaded.wasm`,
  mjs: `${self.location.origin}/runtime/ort-wasm-simd-threaded.mjs`,
};
const originalFetch = self.fetch.bind(self);
self.fetch = (resource, init) => {
  const request =
    resource instanceof Request
      ? new Request(resource, init)
      : new Request(new URL(String(resource), self.location.origin), init);
  if (
    request.method !== 'GET' ||
    request.url.includes('?') ||
    (!request.url.startsWith(`${self.location.origin}/models/`) &&
      !request.url.startsWith(`${self.location.origin}/runtime/`))
  )
    throw new Error('Only local static model/runtime GETs are allowed.');
  return originalFetch(request);
};
env.fetch = self.fetch;
self.XMLHttpRequest = self.WebSocket = class {
  constructor() {
    throw new Error('Network channel disabled.');
  }
};
let classifier;
self.onmessage = async ({ data }) => {
  try {
    if (
      typeof data.text !== 'string' ||
      !data.text.trim() ||
      data.text.length > 800 ||
      !Array.isArray(data.labels) ||
      data.labels.length < 2 ||
      data.labels.length > 12 ||
      data.labels.some((label) => typeof label !== 'string' || !label.trim() || label.length > 120)
    )
      throw new Error('Invalid categorization input');
    const started = performance.now();
    if (!classifier) {
      classifier = await pipeline('zero-shot-classification', 'Xenova/nli-deberta-v3-xsmall', {
        device: 'wasm',
        dtype: 'q8',
      });
      self.postMessage({ kind: 'loaded', ms: performance.now() - started });
    }
    const inferenceStart = performance.now();
    const result = await classifier(data.text, data.labels, {
      multi_label: false,
      hypothesis_template: 'This text is about {}.',
    });
    self.postMessage({ kind: 'result', result, ms: performance.now() - inferenceStart });
  } catch (error) {
    self.postMessage({ kind: 'error', error: String(error), stack: error.stack });
  }
};
