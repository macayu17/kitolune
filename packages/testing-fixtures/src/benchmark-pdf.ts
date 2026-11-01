import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  const typed = new TextEncoder().encode(type);
  out.set(typed, 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Deterministic RGB gradient PNG, stored with uncompressed deflate blocks. */
export function createGradientPng(width: number, height: number, seed: number): Uint8Array {
  const rowBytes = width * 3 + 1;
  const raw = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * rowBytes] = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = y * rowBytes + 1 + x * 3;
      raw[offset] = (x * 255) / width;
      raw[offset + 1] = (y * 255) / height;
      raw[offset + 2] = (seed * 37 + x + y) & 0xff;
    }
  }
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  for (let start = 0; start < raw.length; start += 65535) {
    const end = Math.min(raw.length, start + 65535);
    const length = end - start;
    const header = new Uint8Array(5);
    header[0] = end === raw.length ? 1 : 0;
    header[1] = length & 0xff;
    header[2] = length >>> 8;
    header[3] = ~length & 0xff;
    header[4] = (~length >>> 8) & 0xff;
    blocks.push(header, raw.subarray(start, end));
  }
  let a = 1;
  let b = 0;
  for (const byte of raw) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  const adler = new Uint8Array(4);
  new DataView(adler.buffer).setUint32(0, ((b << 16) | a) >>> 0);
  blocks.push(adler);
  const idat = new Uint8Array(blocks.reduce((sum, item) => sum + item.length, 0));
  let cursor = 0;
  for (const block of blocks) {
    idat.set(block, cursor);
    cursor += block.length;
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((sum, item) => sum + item.length, 0));
  cursor = 0;
  for (const part of parts) {
    png.set(part, cursor);
    cursor += part.length;
  }
  return png;
}

export interface BenchmarkPdfOptions {
  id: string;
  pages: number;
  imageEvery?: number;
}

/** Synthetic text, vector and raster pages. Every page states its number and fixture id. */
export async function createBenchmarkPdf({
  id,
  pages,
  imageEvery = 0,
}: BenchmarkPdfOptions): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle(`Kitolune synthetic fixture ${id}`);
  document.setProducer('Kitolune testing-fixtures');
  document.setCreationDate(new Date('2026-01-01T00:00:00Z'));
  document.setModificationDate(new Date('2026-01-01T00:00:00Z'));
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const mono = await document.embedFont(StandardFonts.Courier);
  const images = imageEvery > 0 ? [await document.embedPng(createGradientPng(320, 200, 1))] : [];

  for (let index = 0; index < pages; index += 1) {
    const page = document.addPage([612, 792]);
    const number = index + 1;
    page.drawText(`${id} page ${number} of ${pages}`, { x: 54, y: 738, size: 20, font: bold });
    for (let line = 0; line < 18; line += 1) {
      page.drawText(
        `Line ${line + 1}: synthetic benchmark sentence ${number}-${line + 1}. No private content is used.`,
        {
          x: 54,
          y: 700 - line * 16,
          size: 10,
          font: line % 5 === 0 ? mono : regular,
          color: rgb(0.13, 0.15, 0.2),
        },
      );
    }
    for (let shape = 0; shape < 12; shape += 1) {
      page.drawRectangle({
        x: 54 + (shape % 6) * 84,
        y: 300 - Math.floor(shape / 6) * 70,
        width: 64,
        height: 48,
        borderWidth: 1.5,
        borderColor: rgb(0.14, 0.2, 0.34),
        color: rgb(((shape * 40) % 255) / 255, 0.7, 0.85),
        opacity: 0.8,
        rotate: degrees(shape * 3),
      });
    }
    page.drawEllipse({
      x: 480,
      y: 120,
      xScale: 60,
      yScale: 40,
      borderColor: rgb(0.56, 0.14, 0.19),
      borderWidth: 2,
    });
    page.drawLine({
      start: { x: 54, y: 90 },
      end: { x: 558, y: 90 },
      thickness: 1,
      color: rgb(0.4, 0.4, 0.45),
    });
    const image = images[0];
    if (image && number % imageEvery === 0)
      page.drawImage(image, { x: 54, y: 40, width: 240, height: 150 });
  }
  return document.save({ useObjectStreams: false });
}

/**
 * A structurally valid PDF whose trailer references an /Encrypt dictionary.
 * It is not real encryption; it exercises the "encrypted input is refused" path.
 */
export function createEncryptedMarkerPdf(): Uint8Array {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>',
    '<< /Filter /Standard /V 1 /R 2 /O <00> /U <00> /P -4 >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<01> <01>] >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}
