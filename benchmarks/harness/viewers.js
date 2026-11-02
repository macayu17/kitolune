import { createStudioEngine } from '../../apps/web/src/lib/studio-engine';
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.mjs';
let engine;
let kind;
let document;
let loading;
let pdfjsWorker;
let session;
const image = window.document.querySelector('img');
const canvas = window.document.querySelector('canvas');

window.start = async (name) => {
  kind = name;
  const start = performance.now();
  if (kind === 'pdfium') {
    const bytes = await (await fetch('/pdfium.wasm')).arrayBuffer();
    session = await createStudioEngine(
      { bytes, workerUrl: new URL('/studio.worker.js', location.origin).href },
      new AbortController().signal,
    );
    engine = session.engine;
  } else {
    pdfjsWorker = pdfjs.PDFWorker.create({});
    await pdfjsWorker.promise;
  }
  return { initMs: performance.now() - start };
};

async function render(index, scale = 1) {
  if (kind === 'pdfium') {
    const blob = await engine
      .renderPage(document, document.pages[index], {
        scaleFactor: scale,
        withForms: true,
        withAnnotations: true,
      })
      .toPromise();
    const url = URL.createObjectURL(blob);
    image.src = url;
    try {
      await image.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    image.hidden = false;
    canvas.hidden = true;
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  const page = await document.getPage(index + 1);
  const viewport = page.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
  image.hidden = true;
  canvas.hidden = false;
  return { width: canvas.width, height: canvas.height };
}

window.run = async (id, extended = false, keepOpen = false) => {
  window.step = 'fetch fixture';
  const bytes = await (await fetch(`/fixtures/${id}.pdf`)).arrayBuffer();
  const heapBefore = performance.memory?.usedJSHeapSize ?? null;
  const longTasks = [];
  const observer = PerformanceObserver.supportedEntryTypes.includes('longtask')
    ? new PerformanceObserver((list) =>
        longTasks.push(...list.getEntries().map((entry) => entry.duration)),
      )
    : null;
  observer?.observe({ entryTypes: ['longtask'] });
  const start = performance.now();
  window.step = 'open document';
  if (kind === 'pdfium') {
    document = await engine
      .openDocumentBuffer({ id: crypto.randomUUID(), content: bytes })
      .toPromise();
  } else {
    loading = pdfjs.getDocument({
      worker: pdfjsWorker,
      data: bytes,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
      wasmUrl: '/pdfjs/wasm/',
      useSystemFonts: false,
    });
    document = await loading.promise;
  }
  const openedMs = performance.now() - start;
  window.step = 'render first page';
  const dimensions = await render(0);
  await new Promise(requestAnimationFrame);
  const firstRenderMs = performance.now() - start;
  window.step = 'extract text';
  let text;
  let pageCount;
  if (kind === 'pdfium') {
    text = await engine.extractText(document, [0]).toPromise();
    pageCount = document.pages.length;
  } else {
    const content = await (await document.getPage(1)).getTextContent();
    text = content.items.map((item) => item.str ?? '').join(' ');
    pageCount = document.numPages;
  }
  const result = {
    openedMs,
    firstRenderMs,
    dimensions,
    pageCount,
    firstPageMarker: text.includes(`${id} page 1 of ${pageCount}`),
    heapBefore,
    heapAfterRender: performance.memory?.usedJSHeapSize ?? null,
  };
  if (extended) {
    const frames = [];
    const renderWork = [];
    const scrollStart = performance.now();
    // This measures serial page navigation and frame intervals, not a finished virtual scroller.
    for (let index = 0; index < Math.min(pageCount, 250); index++) {
      const before = performance.now();
      await render(index);
      renderWork.push(performance.now() - before);
      await new Promise(requestAnimationFrame);
      frames.push(performance.now() - before);
    }
    result.navigation = {
      pages: frames.length,
      elapsedMs: performance.now() - scrollStart,
      frameIntervalsMs: frames,
      pageWorkMs: renderWork,
      liveSurfaces: window.document.querySelectorAll('canvas,img').length,
    };
    const zoom = performance.now();
    await render(0, 2);
    await render(0, 1);
    result.zoomRoundtripMs = performance.now() - zoom;
  }
  observer?.disconnect();
  result.longTasksMs = longTasks;
  if (!keepOpen) await window.closeCurrent();
  result.heapAfterClose = performance.memory?.usedJSHeapSize ?? null;
  return result;
};

window.capturePage = (index, scale = 1) => render(index, scale);
window.extractPage = async (index) => {
  if (kind === 'pdfium') return engine.extractText(document, [index]).toPromise();
  const content = await (await document.getPage(index + 1)).getTextContent();
  return content.items.map((item) => item.str ?? '').join(' ');
};
window.closeCurrent = async () => {
  if (kind === 'pdfium') await engine.closeDocument(document).toPromise();
  else await loading.destroy();
  document = null;
  loading = null;
};
window.stop = async () => {
  session?.dispose();
  pdfjsWorker?.destroy();
  engine = null;
};
