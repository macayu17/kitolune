import UPNG from '@pdf-lib/upng';
import { unzlibSync, zipSync } from 'fflate';
import { PDFArray, PDFDict, PDFName, PDFNumber, PDFStream } from 'pdf-lib';
import { JobError } from '@kitolune/processing-core';
import { loadPdf } from '@kitolune/pdf-engine';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';

const PIXEL_LIMIT = 8_000_000;
const ARCHIVE_LIMIT = 32 * 1024 * 1024;
const IMAGE_LIMIT = 60;

function number(stream: PDFStream, key: string) {
  const value = stream.dict.lookup(PDFName.of(key));
  return value instanceof PDFNumber ? value.asNumber() : 0;
}

function filter(stream: PDFStream) {
  const value = stream.dict.lookup(PDFName.of('Filter'));
  return value instanceof PDFArray && value.size() === 1 ? value.lookup(0) : value;
}

function samples(stream: PDFStream, length: number) {
  const data = stream.getContents();
  const encoding = filter(stream);
  if (!encoding) return data.length === length ? data : undefined;
  const parameters = stream.dict.lookup(PDFName.of('DecodeParms'));
  if (encoding !== PDFName.of('FlateDecode') || parameters) return undefined;
  try {
    const result = unzlibSync(data, { out: new Uint8Array(length + 1) });
    return result.length === length ? result : undefined;
  } catch {
    return undefined;
  }
}

function extractImage(stream: PDFStream) {
  if (
    stream.dict.has(PDFName.of('ImageMask')) ||
    stream.dict.has(PDFName.of('Mask')) ||
    stream.dict.has(PDFName.of('Decode'))
  )
    return undefined;
  const width = number(stream, 'Width');
  const height = number(stream, 'Height');
  const size = width * height;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    size > PIXEL_LIMIT
  )
    return undefined;
  const mask = stream.dict.lookup(PDFName.of('SMask'));
  const compressed = stream.getContents();
  if (
    filter(stream) === PDFName.of('DCTDecode') &&
    !mask &&
    compressed[0] === 0xff &&
    compressed[1] === 0xd8 &&
    compressed.at(-2) === 0xff &&
    compressed.at(-1) === 0xd9
  )
    return { extension: 'jpg', bytes: compressed };
  const color = stream.dict.lookup(PDFName.of('ColorSpace'));
  const channels =
    color === PDFName.of('DeviceRGB') ? 3 : color === PDFName.of('DeviceGray') ? 1 : 0;
  if (!channels || number(stream, 'BitsPerComponent') !== 8) return undefined;
  const pixels = samples(stream, size * channels);
  if (!pixels) return undefined;
  let alpha: Uint8Array | undefined;
  if (mask) {
    if (
      !(mask instanceof PDFStream) ||
      number(mask, 'Width') !== width ||
      number(mask, 'Height') !== height ||
      number(mask, 'BitsPerComponent') !== 8 ||
      mask.dict.has(PDFName.of('Decode')) ||
      mask.dict.has(PDFName.of('Matte')) ||
      mask.dict.lookup(PDFName.of('ColorSpace')) !== PDFName.of('DeviceGray')
    )
      return undefined;
    alpha = samples(mask, size);
    if (!alpha) return undefined;
  }
  const rgba = new Uint8Array(size * 4);
  for (let index = 0; index < size; index += 1) {
    const offset = index * channels;
    rgba[index * 4] = pixels[offset]!;
    rgba[index * 4 + 1] = pixels[offset + (channels === 3 ? 1 : 0)]!;
    rgba[index * 4 + 2] = pixels[offset + (channels === 3 ? 2 : 0)]!;
    rgba[index * 4 + 3] = alpha?.[index] ?? 255;
  }
  return { extension: 'png', bytes: new Uint8Array(UPNG.encode([rgba.buffer], width, height, 0)) };
}

export async function extractEmbeddedPdfImages(input: Uint8Array, signal: AbortSignal) {
  const pdf = await loadPdf(input);
  const pages = pdf.getPages();
  if (pages.length > MERGE_LIMITS.maxPages)
    throw new JobError('invalid-input', 'Choose a PDF with up to 1,000 pages.');
  const images = new Set<PDFStream>();
  const resources = new Set<PDFDict>();
  const queue = pages.map((page) => page.node.Resources());
  while (queue.length) {
    const resource = queue.pop();
    if (!(resource instanceof PDFDict) || resources.has(resource)) continue;
    resources.add(resource);
    const objects = resource.lookup(PDFName.of('XObject'));
    if (!(objects instanceof PDFDict)) continue;
    for (const [, item] of objects.entries()) {
      const stream = pdf.context.lookup(item);
      if (!(stream instanceof PDFStream)) continue;
      const subtype = stream.dict.lookup(PDFName.of('Subtype'));
      if (subtype === PDFName.of('Image')) images.add(stream);
      if (subtype === PDFName.of('Form')) {
        const inner = stream.dict.lookup(PDFName.of('Resources'));
        if (inner instanceof PDFDict) queue.push(inner);
      }
    }
  }
  if (images.size > IMAGE_LIMIT)
    throw new JobError(
      'invalid-input',
      'This tool extracts up to 60 distinct images. Try a smaller PDF.',
    );
  const entries: Record<string, Uint8Array> = {};
  let remaining = ARCHIVE_LIMIT;
  let exported = 0;
  for (const stream of images) {
    signal.throwIfAborted();
    const image = extractImage(stream);
    if (!image) continue;
    remaining -= image.bytes.byteLength;
    if (remaining < 0) throw new JobError('invalid-input', 'The extracted images exceed 32 MiB.');
    entries[`image-${String(++exported).padStart(3, '0')}.${image.extension}`] = image.bytes;
  }
  if (!exported) throw new JobError('invalid-input', 'No supported embedded images were found.');
  if (exported < images.size)
    entries['skipped-images.txt'] = new TextEncoder().encode(
      `${images.size - exported} image objects used a color space, filter, mask, or size outside the supported limits.`,
    );
  return { bytes: zipSync(entries, { level: 0 }), pageCount: pages.length };
}
