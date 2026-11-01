import './network-lockdown';
import { init } from '@embedpdf/pdfium';
import { EngineRunner } from '@embedpdf/engines';
import { PdfEngine, PdfiumNative } from '@embedpdf/engines/pdfium';

globalThis.onmessage = (event: MessageEvent<unknown>) => {
  const data = event.data as { type?: string; wasm?: unknown } | null;
  if (data?.type !== 'initialize' || !(data.wasm instanceof ArrayBuffer)) return;
  globalThis.onmessage = null;
  void prepare(data.wasm).catch(() => globalThis.postMessage({ type: 'startup-error' }));
};

async function prepare(wasmBinary: ArrayBuffer): Promise<void> {
  if (typeof OffscreenCanvas === 'undefined') throw new Error('Worker rendering is unavailable.');
  const probe = new OffscreenCanvas(1, 1);
  if (!probe.getContext('2d') || typeof probe.convertToBlob !== 'function')
    throw new Error('Worker rendering is unavailable.');
  await probe.convertToBlob({ type: 'image/png' });
  probe.width = 0;
  probe.height = 0;
  // Emscripten still resolves a WASM filename when bytes are supplied to a blob worker.
  const module = await init({ wasmBinary, locateFile: () => 'pdfium.wasm' });
  const runner = new EngineRunner();
  runner.engine = new PdfEngine(new PdfiumNative(module), {
    fetcher: () => Promise.reject(new Error('Remote documents are disabled.')),
    imageConverter: async (getImageData, imageType = 'image/png', quality) => {
      const data = getImageData();
      const canvas = new OffscreenCanvas(data.width, data.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot render pages in a worker.');
      context.putImageData(new ImageData(data.data, data.width, data.height), 0, 0);
      try {
        return await canvas.convertToBlob({ type: imageType, quality });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    },
  });
  runner.listen();
  runner.ready();
}
