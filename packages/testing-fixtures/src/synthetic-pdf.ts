import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function createTextPdf(pageTexts: readonly string[]): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const text of pageTexts) {
    const page = document.addPage([612, 792]);
    page.drawText(text, { x: 72, y: 720, size: 18, font, color: rgb(0.1, 0.12, 0.16) });
    page.drawRectangle({
      x: 72,
      y: 640,
      width: 200,
      height: 40,
      borderWidth: 2,
      borderColor: rgb(0.26, 0.35, 0.55),
    });
  }
  return document.save();
}

export function corruptPdf(bytes: Uint8Array): Uint8Array {
  const copy = new Uint8Array(bytes);
  const start = Math.min(copy.length - 1, 32);
  copy[start] = 0x00;
  copy[start + 1] = 0xff;
  return copy;
}
