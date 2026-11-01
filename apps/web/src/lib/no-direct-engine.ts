// Kitolune runs PDFium only in the worker engine. The main-thread engine would
// make the bundler emit a second, unverified copy of pdfium.wasm.
export function createPdfiumEngine(): never {
  throw new Error('The main-thread PDFium engine is not included in this build.');
}
