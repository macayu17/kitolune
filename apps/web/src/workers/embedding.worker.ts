import './network-lockdown';

type EmbeddingInput = {
  type: 'embed';
  sdkUrl: string;
  runtimeUrl: string;
  wasm: ArrayBuffer;
  model: Array<{ path: string; bytes: ArrayBuffer }>;
  texts: string[];
};
type Extractor = (
  texts: string[],
  options: Record<string, unknown>,
) => Promise<{ tolist(): number[][] }>;
type Runtime = {
  BertTokenizer: new (tokenizer: unknown, config: Record<string, unknown>) => unknown;
  AutoModel: { from_pretrained(model: string, options: Record<string, unknown>): Promise<unknown> };
  FeatureExtractionPipeline: new (options: Record<string, unknown>) => Extractor;
  env: {
    allowRemoteModels: boolean;
    allowLocalModels: boolean;
    useBrowserCache: boolean;
    useWasmCache: boolean;
    localModelPath: string;
    fetch: (resource: string | Request, init?: RequestInit) => Promise<Response>;
    backends: { onnx: { wasm: Record<string, unknown> } };
  };
};
function isInput(value: unknown): value is EmbeddingInput {
  if (!value || typeof value !== 'object') return false;
  const input = value as EmbeddingInput;
  return (
    input.type === 'embed' &&
    [input.sdkUrl, input.runtimeUrl].every(
      (url) =>
        typeof url === 'string' &&
        url.startsWith('blob:') &&
        new URL(url).origin === self.location.origin,
    ) &&
    input.wasm instanceof ArrayBuffer &&
    input.wasm.byteLength > 0 &&
    input.wasm.byteLength <= 25 * 1024 * 1024 &&
    Array.isArray(input.model) &&
    input.model.length === 5 &&
    new Set(input.model.map((asset) => asset?.path)).size === 5 &&
    input.model.every(
      (asset) =>
        asset &&
        /^\/ai\/models\/Xenova\/all-MiniLM-L6-v2\/(config\.json|tokenizer\.json|tokenizer_config\.json|special_tokens_map\.json|onnx\/model_quantized\.onnx)$/.test(
          asset.path,
        ) &&
        asset.bytes instanceof ArrayBuffer &&
        asset.bytes.byteLength > 0 &&
        asset.bytes.byteLength <= 25 * 1024 * 1024,
    ) &&
    input.model.reduce((sum, asset) => sum + asset.bytes.byteLength, 0) <= 25 * 1024 * 1024 &&
    Array.isArray(input.texts) &&
    input.texts.length > 0 &&
    input.texts.length <= 129 &&
    input.texts.every(
      (text) => typeof text === 'string' && text.trim().length > 0 && text.length <= 2000,
    ) &&
    input.texts.reduce((sum, text) => sum + text.length, 0) <= 120000
  );
}
let running = false;
self.onmessage = async ({ data }: MessageEvent<unknown>) => {
  if (running) return;
  running = true;
  try {
    if (!isInput(data)) throw new Error('Invalid local AI request.');
    const runtime = (await import(data.sdkUrl)) as Runtime;
    const env = runtime.env;
    env.allowRemoteModels = false;
    env.allowLocalModels = true;
    env.useBrowserCache = false;
    env.useWasmCache = false;
    env.localModelPath = '/ai/models/';
    Object.assign(env.backends.onnx.wasm, {
      numThreads: 1,
      proxy: false,
      wasmBinary: new Uint8Array(data.wasm),
      wasmPaths: { mjs: data.runtimeUrl, wasm: '/ai/runtime/ort-wasm-simd-threaded.wasm' },
    });
    const assets = new Map(data.model.map((asset) => [asset.path, asset.bytes]));
    env.fetch = async (resource, init) => {
      const request =
        resource instanceof Request
          ? new Request(resource, init)
          : new Request(new URL(resource, self.location.origin), init);
      const url = new URL(request.url);
      const bytes = assets.get(url.pathname);
      if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || !bytes)
        throw new Error('Only verified in-memory model assets are available.');
      return new Response(bytes, {
        headers: {
          'Content-Type': url.pathname.endsWith('.json')
            ? 'application/json'
            : 'application/octet-stream',
        },
      });
    };
    const tokenizerConfig = JSON.parse(
      new TextDecoder().decode(
        assets.get('/ai/models/Xenova/all-MiniLM-L6-v2/tokenizer_config.json'),
      ),
    );
    const tokenizerJSON = JSON.parse(
      new TextDecoder().decode(assets.get('/ai/models/Xenova/all-MiniLM-L6-v2/tokenizer.json')),
    );
    const tokenizer = new runtime.BertTokenizer(tokenizerJSON, {
      ...tokenizerConfig,
      model_max_length: 256,
    });
    const model = await runtime.AutoModel.from_pretrained('Xenova/all-MiniLM-L6-v2', {
      device: 'wasm',
      dtype: 'q8',
    });
    const extractor = new runtime.FeatureExtractionPipeline({
      task: 'feature-extraction',
      tokenizer,
      model,
    });
    const vectors: number[][] = [];
    for (let start = 0; start < data.texts.length; start += 16) {
      const result = await extractor(data.texts.slice(start, start + 16), {
        pooling: 'mean',
        normalize: true,
      });
      vectors.push(...result.tolist());
      self.postMessage({
        type: 'progress',
        completed: Math.min(start + 16, data.texts.length),
        total: data.texts.length,
      });
    }
    self.postMessage({ type: 'result', vectors });
  } catch {
    self.postMessage({
      type: 'error',
      message: 'The local AI model could not process this input. Your text stayed on this device.',
    });
  }
};
