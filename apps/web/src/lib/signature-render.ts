import UPNG from '@pdf-lib/upng';
import type { ImageResult } from './image-render';
import { extractSignature, signatureGrid, type SignatureRequest } from './signature-extraction';

export function renderSignature(value: unknown): ImageResult {
  if (!value || typeof value !== 'object') throw new Error('Invalid signature request.');
  const r = value as SignatureRequest;
  signatureGrid(r.width, r.height);
  if (
    r.kind !== 'signature' ||
    !Array.isArray(r.files) ||
    r.files.length !== 1 ||
    !(r.files[0]?.buffer instanceof ArrayBuffer)
  )
    throw new Error('Choose one signature image.');
  const result = extractSignature(new Uint8Array(r.files[0].buffer), r.width, r.height, r.options);
  const png = UPNG.encode([result.pixels.buffer], result.width, result.height, 0);
  if (png.byteLength > 32 * 1024 * 1024) throw new Error('The exported signature exceeds 32 MiB.');
  return {
    note: `${result.width} × ${result.height} pixels · background ${result.background} · ${result.removed}% of pixels refined.`,
    shots: [{ name: 'kitolune-signature.png', type: 'image/png', buffer: png }],
  };
}
