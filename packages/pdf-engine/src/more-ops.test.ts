import { describe, expect, it } from 'vitest';
import { encode } from 'jpeg-js';
import { degrees, PDFDocument, PDFName, PDFNumber, PDFRawStream, StandardFonts } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { createTextPdf } from '@kitolune/testing-fixtures';
import { editMore, reportPdf, splitPdfBySize } from './more-ops';

async function text(bytes: Uint8Array): Promise<string> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { createRequire } = await import('node:module');
  const { default: path } = await import('node:path');
  const require = createRequire(import.meta.url);
  const standardFontDataUrl = `${path
    .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
    .split(path.sep)
    .join('/')}/`;
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl });
  const pdf = await task.promise;
  try {
    const pages = [];
    for (let page = 1; page <= pdf.numPages; page += 1) {
      const content = await (await pdf.getPage(page)).getTextContent();
      pages.push(
        content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .trim(),
      );
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

describe('more pdf operations', () => {
  it('reports metadata, sizes, and fonts', async () => {
    const input = await createTextPdf(['ONE']);
    expect(await reportPdf('meta', input)).toContain('Pages: 1');
    expect(await reportPdf('sizes', input)).toContain('612 by 792');
    expect(await reportPdf('fonts', input)).toMatch(/Helvetica/);
    expect(await reportPdf('outline', input)).toContain('no outline');
  });

  it('counts physical pages and uses rotation to classify their displayed orientation', async () => {
    const document = await PDFDocument.create();
    document.addPage([612, 792]);
    document.addPage([612, 792]).setRotation(degrees(90));
    document.addPage([400, 400]);
    const report = await reportPdf('sizes', await document.save());
    expect(report).toContain('Pages: 3\nPortrait: 1 | Landscape: 1 | Square: 1');
    expect(report).toContain('Page 2: 612 by 792 points, rotated 90 degrees (landscape)');
  });

  it('adds a margin, signs, inserts blanks, and mixes two files', async () => {
    const input = await createTextPdf(['ONE']);
    const margined = await editMore('margin', [input], { margin: 36 });
    const page = (await PDFDocument.load(margined.bytes)).getPage(0);
    expect(page.getSize().width).toBeCloseTo(684, 0);
    expect(await text(margined.bytes)).toContain('ONE');

    const signed = await editMore('sign', [input], { text: 'A. Signer' });
    expect(await text(signed.bytes)).toContain('A. Signer');
    const twoPages = await createTextPdf(['ONE', 'TWO']);
    const lastOnly = (
      await text((await editMore('sign', [twoPages], { text: 'A. Signer' })).bytes)
    ).split(String.fromCharCode(10));
    expect(lastOnly[0]).not.toContain('A. Signer');
    expect(lastOnly[1]).toContain('A. Signer');
    const everyPage = await editMore('sign', [twoPages], {
      text: 'A. Signer',
      where: 'all',
      align: 'left',
      size: 24,
      style: 'plain',
    });
    expect(
      (await text(everyPage.bytes))
        .split(String.fromCharCode(10))
        .every((page) => page.includes('A. Signer')),
    ).toBe(true);

    const inserted = await editMore('insert', [input], { where: 'start', count: 1 });
    expect(inserted.pageCount).toBe(2);
    expect((await text(inserted.bytes)).split('\n')[1]).toContain('ONE');

    const mixed = await editMore('mix', [input, await createTextPdf(['TWO'])], {
      order: 'alternate',
    });
    const mixedText = await text(mixed.bytes);
    expect(mixedText.indexOf('ONE')).toBeLessThan(mixedText.indexOf('TWO'));
  });

  it('makes a booklet and splits a large page budget', async () => {
    const input = await createTextPdf(['ONE', 'TWO', 'THREE', 'FOUR']);
    const booklet = await editMore('booklet', [input], { pages: 'all' });
    expect(booklet.pageCount).toBe(2);
    const bookletText = await text(booklet.bytes);
    expect(bookletText).toContain('ONE');
    expect(bookletText).toContain('FOUR');

    const bulky = await PDFDocument.create();
    for (let index = 0; index < 3; index += 1) {
      const page = bulky.addPage();
      const random = new Uint8Array(12_000);
      for (let byte = 0; byte < random.length; byte += 1)
        random[byte] = (byte * 17 + index * 31) % 256;
      page.node.set(PDFName.of('Metadata'), bulky.context.register(bulky.context.stream(random)));
    }
    const sized = await splitPdfBySize(await bulky.save(), 2);
    expect(sized.outputCount).toBeGreaterThan(1);
    expect(sized.mime).toBe('application/zip');
    expect(Object.keys(unzipSync(sized.bytes)).length).toBe(sized.outputCount);
  });

  it('repacks a file, stores info, and writes an invoice', async () => {
    const input = await createTextPdf(['ONE']);
    expect((await editMore('repack', [input], { pages: 'all' })).pageCount).toBe(1);
    const info = await editMore('props', [input], {
      title: 'Hello',
      author: 'Ada',
      subject: 'Notes',
      keywords: 'kit',
    });
    const document = await PDFDocument.load(info.bytes);
    expect(document.getTitle()).toBe('Hello');
    expect(document.getAuthor()).toBe('Ada');
    expect(
      (await editMore('invoice', [], { title: 'Invoice', body: 'Design 120' })).pageCount,
    ).toBe(1);
  });

  it('flattens a text field into the page', async () => {
    const document = await PDFDocument.create();
    const page = document.addPage([612, 792]);
    const form = document.getForm();
    const field = form.createTextField('Name');
    field.setText('FIELD_MARK');
    field.addToPage(page, { x: 72, y: 400, width: 200, height: 20 });
    const flat = await editMore('flatten', [await document.save()], { pages: 'all' });
    expect(await text(flat.bytes)).toContain('FIELD_MARK');
    expect((await PDFDocument.load(flat.bytes)).getForm().getFields()).toHaveLength(0);
  });

  it('recompresses a large JPEG without growing text or changing the page box', async () => {
    const width = 1800;
    const height = 900;
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        pixels[index] = Math.round((x / width) * 255);
        pixels[index + 1] = Math.round((y / height) * 255);
        pixels[index + 2] = (x + y) % 64;
        pixels[index + 3] = 255;
      }
    }
    const document = await PDFDocument.create();
    const image = await document.embedJpg(
      new Uint8Array(encode({ data: pixels, width, height }, 95).data),
    );
    const page = document.addPage([612, 792]);
    page.drawImage(image, { x: 72, y: 180, width: 468, height: 360 });
    page.drawText('KEEP_PHOTO_TEXT', {
      x: 72,
      y: 720,
      size: 18,
      font: await document.embedFont(StandardFonts.Helvetica),
    });
    const input = await document.save({ useObjectStreams: false });
    const compressed = await editMore('repack', [input], { pages: 'all' });
    expect(compressed.bytes.byteLength).toBeLessThan(input.byteLength * 0.85);
    expect(await text(compressed.bytes)).toContain('KEEP_PHOTO_TEXT');
    const savedPage = (await PDFDocument.load(compressed.bytes)).getPage(0);
    expect(savedPage.getWidth()).toBeCloseTo(612, 0);
    expect(savedPage.getHeight()).toBeCloseTo(792, 0);
    const images = [];
    for (const [, object] of (
      await PDFDocument.load(compressed.bytes)
    ).context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const subtype = object.dict.lookup(PDFName.of('Subtype'));
      if (!(subtype instanceof PDFName) || !subtype.asString().endsWith('Image')) continue;
      const imageWidth = object.dict.lookup(PDFName.of('Width'));
      const imageHeight = object.dict.lookup(PDFName.of('Height'));
      const filter = object.dict.lookup(PDFName.of('Filter'));
      if (!(imageWidth instanceof PDFNumber) || !(imageHeight instanceof PDFNumber)) continue;
      images.push({
        width: imageWidth.asNumber(),
        height: imageHeight.asNumber(),
        filter: filter instanceof PDFName ? filter.asString().replace(/^\//, '') : 'other',
      });
    }
    expect(images).toEqual([{ width: 1600, height: 800, filter: 'DCTDecode' }]);

    const plain = await createTextPdf(['ONE']);
    const repacked = await editMore('repack', [plain], { pages: 'all' });
    expect(repacked.bytes.byteLength).toBeLessThanOrEqual(plain.byteLength);
    expect(await text(repacked.bytes)).toContain('ONE');
  });

  it('recompresses a 12-megapixel phone photo', { timeout: 60_000 }, async () => {
    const width = 4000;
    const height = 3000;
    const pixels = new Uint8Array(width * height * 4).map((_, index) =>
      index % 4 === 3 ? 255 : (index * 7) % 251,
    );
    const document = await PDFDocument.create();
    const image = await document.embedJpg(
      new Uint8Array(encode({ data: pixels, width, height }, 90).data),
    );
    document.addPage([612, 792]).drawImage(image, { x: 0, y: 0, width: 612, height: 792 });
    const input = await document.save({ useObjectStreams: false });
    const compressed = await editMore('repack', [input], { pages: 'all' });
    expect(compressed.bytes.byteLength).toBeLessThan(input.byteLength * 0.5);
  });

  it('does not recompress a JPEG marked with an unsupported color space', async () => {
    const width = 1800;
    const height = 900;
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        pixels[index] = Math.round((x / width) * 255);
        pixels[index + 1] = Math.round((y / height) * 255);
        pixels[index + 2] = (x * 3 + y) % 128;
        pixels[index + 3] = 255;
      }
    }
    const document = await PDFDocument.create();
    const image = await document.embedJpg(
      new Uint8Array(encode({ data: pixels, width, height }, 95).data),
    );
    const page = document.addPage([612, 792]);
    page.drawImage(image, { x: 36, y: 200, width: 500, height: 250 });
    page.drawText('KEEP_CMYK_SKIP', {
      x: 72,
      y: 720,
      size: 18,
      font: await document.embedFont(StandardFonts.Helvetica),
    });
    const marked = await PDFDocument.load(await document.save({ useObjectStreams: false }));
    for (const [, object] of marked.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const subtype = object.dict.lookup(PDFName.of('Subtype'));
      if (subtype instanceof PDFName && subtype.asString().endsWith('Image')) {
        object.dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceCMYK'));
      }
    }
    const input = await marked.save({ useObjectStreams: false });
    const compressed = await editMore('repack', [input], { pages: 'all' });
    expect(compressed.bytes.byteLength).toBeLessThanOrEqual(input.byteLength);
    expect(await text(compressed.bytes)).toContain('KEEP_CMYK_SKIP');
    const saved = await PDFDocument.load(compressed.bytes);
    const sizes = [];
    for (const [, object] of saved.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const subtype = object.dict.lookup(PDFName.of('Subtype'));
      if (!(subtype instanceof PDFName) || !subtype.asString().endsWith('Image')) continue;
      const imageWidth = object.dict.lookup(PDFName.of('Width'), PDFNumber);
      sizes.push(imageWidth.asNumber());
    }
    expect(sizes).toEqual([1800]);

    const controller = new AbortController();
    controller.abort();
    await expect(
      editMore('repack', [input], { pages: 'all' }, { signal: controller.signal }),
    ).rejects.toThrow(/cancelled/i);
  });
});
