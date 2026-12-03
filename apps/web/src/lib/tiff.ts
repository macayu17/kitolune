/** TIFF 6 baseline RGB, with one uncompressed strip and pixels in row order. */
export function encodeTiff({ data, width, height }: ImageData, dpi: number): ArrayBuffer {
  const directory = 8;
  const entries = 13;
  const bits = directory + 2 + entries * 12 + 4;
  const xResolution = bits + 6;
  const yResolution = xResolution + 8;
  const strip = yResolution + 8;
  const size = width * height * 3;
  const buffer = new ArrayBuffer(strip + size);
  const view = new DataView(buffer);
  view.setUint16(0, 0x4949, true);
  view.setUint16(2, 42, true);
  view.setUint32(4, directory, true);
  view.setUint16(directory, entries, true);
  const fields = [
    [256, 4, 1, width],
    [257, 4, 1, height],
    [258, 3, 3, bits],
    [259, 3, 1, 1],
    [262, 3, 1, 2],
    [273, 4, 1, strip],
    [277, 3, 1, 3],
    [278, 4, 1, height],
    [279, 4, 1, size],
    [282, 5, 1, xResolution],
    [283, 5, 1, yResolution],
    [284, 3, 1, 1],
    [296, 3, 1, 2],
  ] as const;
  fields.forEach(([tag, type, count, value], index) => {
    const offset = directory + 2 + index * 12;
    view.setUint16(offset, tag, true);
    view.setUint16(offset + 2, type, true);
    view.setUint32(offset + 4, count, true);
    view.setUint32(offset + 8, value, true);
  });
  for (let index = 0; index < 3; index += 1) view.setUint16(bits + index * 2, 8, true);
  for (const offset of [xResolution, yResolution]) {
    view.setUint32(offset, dpi, true);
    view.setUint32(offset + 4, 1, true);
  }
  const output = new Uint8Array(buffer);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const target = strip + pixel * 3;
    const source = pixel * 4;
    output[target] = data[source]!;
    output[target + 1] = data[source + 1]!;
    output[target + 2] = data[source + 2]!;
  }
  return buffer;
}
