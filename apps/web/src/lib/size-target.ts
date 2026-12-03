// Helpers for "make this fit the portal" tools: hit a file-size window, clean up phone scans,
// and the upload rules of common forms. Pure functions, so they are unit tested.

/**
 * Find the highest JPEG quality whose output is at most `maxBytes`, by binary search.
 * `encode` returns the byte size at a quality. Returns null when even `low` is too big.
 */
export async function highestQualityUnder(
  encode: (quality: number) => Promise<number>,
  maxBytes: number,
  low = 0.3,
  high = 0.92,
): Promise<number | null> {
  if ((await encode(high)) <= maxBytes) return high;
  if ((await encode(low)) > maxBytes) return null;
  let best = low;
  for (let step = 0; step < 7; step += 1) {
    const middle = (best + high) / 2;
    if ((await encode(middle)) <= maxBytes) best = middle;
    else high = middle;
  }
  return best;
}

/** Make a phone photo of a page look like a scan: grayscale, white paper, dark ink. In place. */
export function cleanScan(data: Uint8ClampedArray): void {
  const histogram = new Uint32Array(256);
  const gray = new Uint8ClampedArray(data.length / 4);
  for (let index = 0; index < gray.length; index += 1) {
    const o = index * 4;
    gray[index] = 0.299 * data[o]! + 0.587 * data[o + 1]! + 0.114 * data[o + 2]!;
    histogram[gray[index]!]! += 1;
  }
  // Ink is the darkest 2 %, paper the brightest 30 %: stretch between them so shadows go white.
  const level = (share: number) => {
    let seen = 0;
    for (let value = 0; value < 256; value += 1) {
      seen += histogram[value]!;
      if (seen >= gray.length * share) return value;
    }
    return 255;
  };
  const ink = level(0.02);
  const paper = Math.max(ink + 1, level(0.7));
  for (let index = 0; index < gray.length; index += 1) {
    const t = Math.min(1, Math.max(0, (gray[index]! - ink) / (paper - ink)));
    const value = 255 * t ** 1.6;
    const o = index * 4;
    data[o] = data[o + 1] = data[o + 2] = value;
  }
}

export type UploadRule = {
  id: string;
  label: string;
  /** Output size in pixels. The cm sizes in notices are a shape, not a pixel count. */
  width: number;
  height: number;
  minKb: number;
  maxKb: number;
  /** Photos fill the frame; signatures keep the whole image on white. */
  fit: 'cover' | 'contain';
  source?: string;
};

const NEET = 'NTA Information Bulletin NEET (UG) 2026, checked 2 December 2026';

export const uploadRules: UploadRule[] = [
  {
    id: 'neet-photo',
    label: 'NEET (UG) 2026 · passport photo',
    width: 350,
    height: 450,
    minKb: 10,
    maxKb: 200,
    fit: 'cover',
    source: NEET,
  },
  {
    id: 'neet-postcard',
    label: 'NEET (UG) 2026 · postcard photo (4 × 6 in)',
    width: 800,
    height: 1200,
    minKb: 10,
    maxKb: 200,
    fit: 'cover',
    source: NEET,
  },
  {
    id: 'neet-signature',
    label: 'NEET (UG) 2026 · signature',
    width: 350,
    height: 150,
    minKb: 10,
    maxKb: 100,
    fit: 'contain',
    source: NEET,
  },
  {
    id: 'passport-photo',
    label: 'Passport-size photo (3.5 × 4.5 cm), under 50 KB',
    width: 350,
    height: 450,
    minKb: 0,
    maxKb: 50,
    fit: 'cover',
  },
  {
    id: 'signature',
    label: 'Signature strip (3.5 × 1.5 cm), under 20 KB',
    width: 350,
    height: 150,
    minKb: 0,
    maxKb: 20,
    fit: 'contain',
  },
];

/** Where to draw a `sw`×`sh` image on a `dw`×`dh` canvas so it covers or fits inside it, centered. */
export function placeImage(
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  fit: 'cover' | 'contain',
): { x: number; y: number; width: number; height: number } {
  const scale = (fit === 'cover' ? Math.max : Math.min)(dw / sw, dh / sh);
  const width = sw * scale;
  const height = sh * scale;
  return { x: (dw - width) / 2, y: (dh - height) / 2, width, height };
}

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
