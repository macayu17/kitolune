import { BertTokenizer, AutoModel, FeatureExtractionPipeline, env } from './transformers.mjs';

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
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.search ||
    (!url.pathname.startsWith('/models/Xenova/all-MiniLM-L6-v2/') &&
      !url.pathname.startsWith('/runtime/'))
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
let extractor;
self.onmessage = async ({ data }) => {
  try {
    if (
      !Array.isArray(data.texts) ||
      !data.texts.length ||
      data.texts.length > 32 ||
      data.texts.some((text) => typeof text !== 'string' || !text.trim() || text.length > 2000)
    )
      throw new Error('Use 1–32 nonempty passages of at most 2000 characters.');
    const started = performance.now();
    if (!extractor) {
      const config = await (
        await env.fetch('/models/Xenova/all-MiniLM-L6-v2/tokenizer_config.json')
      ).json();
      const tokenizerJSON = await (
        await env.fetch('/models/Xenova/all-MiniLM-L6-v2/tokenizer.json')
      ).json();
      const tokenizer = new BertTokenizer(tokenizerJSON, { ...config, model_max_length: 256 });
      const model = await AutoModel.from_pretrained('Xenova/all-MiniLM-L6-v2', {
        device: 'wasm',
        dtype: 'q8',
      });
      extractor = new FeatureExtractionPipeline({ task: 'feature-extraction', tokenizer, model });
      const longSequenceTokens = tokenizer('hello '.repeat(1200), {
        truncation: true,
        padding: true,
      }).input_ids.dims[1];
      if (longSequenceTokens !== 256) throw new Error('Tokenizer limit was not enforced.');
      self.postMessage({ kind: 'loaded', longSequenceTokens, ms: performance.now() - started });
    }
    const inferenceStart = performance.now();
    const output = await extractor(data.texts, {
      pooling: 'mean',
      normalize: true,
    });
    self.postMessage({
      kind: 'result',
      id: data.id,
      embeddings: output.tolist(),
      ms: performance.now() - inferenceStart,
    });
  } catch (error) {
    self.postMessage({ kind: 'error', id: data.id, error: String(error) });
  }
};
