// Per-pixel photo effects on RGBA data. Pure functions, so they run in the image worker and in tests.

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** One control per effect: its label, range and starting value. `null` means no control. */
export const pixelEffects: Record<
  string,
  { label: string; min: number; max: number; value: number } | null
> = {
  'sepia-filter': { label: 'Strength (%)', min: 0, max: 100, value: 100 },
  'invert-image': null,
  'threshold-image': { label: 'Threshold (0–255)', min: 0, max: 255, value: 128 },
  'posterize-image': { label: 'Levels per channel (2–16)', min: 2, max: 16, value: 4 },
  'solarize-image': { label: 'Threshold (0–255)', min: 0, max: 255, value: 128 },
  'gamma-correction': { label: 'Gamma (0.2–3.0)', min: 0.2, max: 3, value: 1.8 },
  'hue-shift': { label: 'Hue shift (degrees)', min: -180, max: 180, value: 90 },
  'vignette-effect': { label: 'Darkness (%)', min: 0, max: 100, value: 60 },
  'film-grain': { label: 'Grain (%)', min: 0, max: 100, value: 25 },
  'emboss-image': null,
  'edge-detection': null,
  'duotone-generator': null,
};

const clamp = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);
const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

function hexColor(hex: string): [number, number, number] {
  const match = /^#?([\da-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error('Enter the color as a hex code such as #1f6b4e.');
  const value = Number.parseInt(match[1]!, 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

function rotateHue(r: number, g: number, b: number, degrees: number): [number, number, number] {
  // Hue rotation matrix (as used by CSS hue-rotate), which keeps luminance.
  const a = (degrees * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    r * (0.213 + c * 0.787 - s * 0.213) +
      g * (0.715 - c * 0.715 - s * 0.715) +
      b * (0.072 - c * 0.072 + s * 0.928),
    r * (0.213 - c * 0.213 + s * 0.143) +
      g * (0.715 + c * 0.285 + s * 0.14) +
      b * (0.072 - c * 0.072 - s * 0.283),
    r * (0.213 - c * 0.213 - s * 0.787) +
      g * (0.715 - c * 0.715 + s * 0.715) +
      b * (0.072 + c * 0.928 + s * 0.072),
  ];
}

function convolve({ data, width, height }: Pixels, kernel: number[]) {
  const source = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        let sum = 0;
        for (let ky = -1; ky <= 1; ky += 1)
          for (let kx = -1; kx <= 1; kx += 1) {
            const sx = Math.min(width - 1, Math.max(0, x + kx));
            const sy = Math.min(height - 1, Math.max(0, y + ky));
            sum += source[(sy * width + sx) * 4 + channel]! * kernel[(ky + 1) * 3 + kx + 1]!;
          }
        data[o + channel] = clamp(sum);
      }
    }
}

function sobel(pixels: Pixels) {
  const { data, width, height } = pixels;
  const gray = new Float32Array(width * height);
  for (let index = 0; index < gray.length; index += 1)
    gray[index] = luma(data[index * 4]!, data[index * 4 + 1]!, data[index * 4 + 2]!);
  const at = (x: number, y: number) =>
    gray[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))]!;
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const gx =
        at(x + 1, y - 1) +
        2 * at(x + 1, y) +
        at(x + 1, y + 1) -
        at(x - 1, y - 1) -
        2 * at(x - 1, y) -
        at(x - 1, y + 1);
      const gy =
        at(x - 1, y + 1) +
        2 * at(x, y + 1) +
        at(x + 1, y + 1) -
        at(x - 1, y - 1) -
        2 * at(x, y - 1) -
        at(x + 1, y - 1);
      const value = 255 - clamp(Math.hypot(gx, gy));
      const o = (y * width + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = value;
    }
}

/** Apply an effect in place. `amount` uses the range in `pixelEffects`; `color` is used by duotone. */
export function applyPixelEffect(
  id: string,
  pixels: Pixels,
  amount?: number,
  color = '#1f3a93',
): void {
  const spec = pixelEffects[id];
  if (spec === undefined) throw new Error('This effect is not available.');
  const value = spec
    ? Math.min(spec.max, Math.max(spec.min, Number.isFinite(amount) ? amount! : spec.value))
    : 0;
  const { data, width, height } = pixels;
  if (id === 'emboss-image') return convolve(pixels, [-2, -1, 0, -1, 1, 1, 0, 1, 2]);
  if (id === 'edge-detection') return sobel(pixels);
  const dark = id === 'duotone-generator' ? hexColor(color) : [0, 0, 0];
  const gamma = 1 / value;
  for (let index = 0; index < data.length; index += 4) {
    const r = data[index]!;
    const g = data[index + 1]!;
    const b = data[index + 2]!;
    let out: [number, number, number];
    switch (id) {
      case 'sepia-filter': {
        const mix = value / 100;
        const sepia = [
          0.393 * r + 0.769 * g + 0.189 * b,
          0.349 * r + 0.686 * g + 0.168 * b,
          0.272 * r + 0.534 * g + 0.131 * b,
        ];
        out = [r + (sepia[0]! - r) * mix, g + (sepia[1]! - g) * mix, b + (sepia[2]! - b) * mix];
        break;
      }
      case 'invert-image':
        out = [255 - r, 255 - g, 255 - b];
        break;
      case 'threshold-image': {
        const level = luma(r, g, b) >= value ? 255 : 0;
        out = [level, level, level];
        break;
      }
      case 'posterize-image': {
        const step = 255 / (Math.round(value) - 1);
        out = [
          Math.round(r / step) * step,
          Math.round(g / step) * step,
          Math.round(b / step) * step,
        ];
        break;
      }
      case 'solarize-image':
        out = [r > value ? 255 - r : r, g > value ? 255 - g : g, b > value ? 255 - b : b];
        break;
      case 'gamma-correction':
        out = [255 * (r / 255) ** gamma, 255 * (g / 255) ** gamma, 255 * (b / 255) ** gamma];
        break;
      case 'hue-shift':
        out = rotateHue(r, g, b, value);
        break;
      case 'vignette-effect': {
        const pixel = index / 4;
        const dx = (pixel % width) / width - 0.5;
        const dy = Math.floor(pixel / width) / height - 0.5;
        const fall =
          1 - (value / 100) * Math.min(1, Math.max(0, (Math.hypot(dx, dy) - 0.25) / 0.45)) ** 1.5;
        out = [r * fall, g * fall, b * fall];
        break;
      }
      case 'film-grain': {
        const noise = (Math.random() - 0.5) * value * 1.2;
        out = [r + noise, g + noise, b + noise];
        break;
      }
      default: {
        // Duotone: shadows take the chosen color, highlights go to white.
        const t = luma(r, g, b) / 255;
        out = [
          dark[0]! + (255 - dark[0]!) * t,
          dark[1]! + (255 - dark[1]!) * t,
          dark[2]! + (255 - dark[2]!) * t,
        ];
      }
    }
    data[index] = clamp(out[0]);
    data[index + 1] = clamp(out[1]);
    data[index + 2] = clamp(out[2]);
  }
}
