import {
  AutoTokenizer,
  AutoModelForSeq2SeqLM,
  Text2TextGenerationPipeline,
  env,
} from './transformers.mjs';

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
let generator;
self.onmessage = async ({ data }) => {
  try {
    const started = performance.now();
    if (!generator) {
      const options = { device: 'wasm', dtype: 'q8' };
      const [tokenizer, model] = await Promise.all([
        AutoTokenizer.from_pretrained('Xenova/flan-t5-small', options),
        AutoModelForSeq2SeqLM.from_pretrained('Xenova/flan-t5-small', options),
      ]);
      generator = new Text2TextGenerationPipeline({
        task: 'text2text-generation',
        tokenizer,
        model,
      });
      self.postMessage({ kind: 'loaded', ms: performance.now() - started });
    }
    const inferenceStart = performance.now();
    const result = await generator(data.prompt, {
      max_new_tokens: 64,
      do_sample: false,
      num_beams: 1,
    });
    self.postMessage({
      kind: 'result',
      id: data.id,
      result,
      ms: performance.now() - inferenceStart,
    });
  } catch (error) {
    self.postMessage({ kind: 'error', error: String(error), stack: error.stack });
  }
};
