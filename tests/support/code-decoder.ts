import { createRequire } from 'node:module';
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from '@zxing/library';
const require = createRequire(new URL('../../apps/web/package.json', import.meta.url));
type SharpImage = {
  flatten(options: { background: string }): SharpImage;
  ensureAlpha(): SharpImage;
  raw(): SharpImage;
  toBuffer(options: {
    resolveWithObject: true;
  }): Promise<{ data: Buffer; info: { width: number; height: number } }>;
};
const sharp = require(
  require.resolve('sharp', { paths: [require.resolve('next/package.json')] }),
) as (bytes: Buffer) => SharpImage;
export async function rasterCode(bytes: Buffer, flatten = true) {
  const image = sharp(bytes);
  return (flatten ? image.flatten({ background: '#fff' }) : image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
}
export async function decodeCode(bytes: Buffer, format = BarcodeFormat.QR_CODE, pure = true) {
  const { data, info } = await rasterCode(bytes);
  const pixels = new Int32Array(info.width * info.height);
  for (let index = 0; index < pixels.length; index++)
    pixels[index] = (data[index * 4]! << 16) | (data[index * 4 + 1]! << 8) | data[index * 4 + 2]!;
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, [format]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  if (format === BarcodeFormat.QR_CODE && pure) hints.set(DecodeHintType.PURE_BARCODE, true);
  return new MultiFormatReader()
    .decode(
      new BinaryBitmap(
        new HybridBinarizer(new RGBLuminanceSource(pixels, info.width, info.height)),
      ),
      hints,
    )
    .getText();
}
