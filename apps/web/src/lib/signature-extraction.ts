export type SignatureSettings = {
  method: 'all' | 'edges' | 'green';
  background: string;
  tolerance: number;
  softness: number;
  defringe: boolean;
  trim: boolean;
  padding: number;
  replacement: string;
  ink: string;
};
export const defaultSignatureSettings: SignatureSettings = {
  method: 'all',
  background: 'auto',
  tolerance: 12,
  softness: 1,
  defringe: true,
  trim: true,
  padding: 12,
  replacement: '',
  ink: '',
};
export type SignatureRequest = {
  kind: 'signature';
  files: { name: string; type: string; buffer: ArrayBuffer }[];
  width: number;
  height: number;
  options: SignatureSettings;
};
export function signatureGrid(width: number, height: number) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 4096 ||
    height > 4096 ||
    width * height > 4_000_000
  )
    throw new Error(
      'Signature extraction accepts up to 4 million pixels and 4,096 pixels on either edge.',
    );
}
export function parseSignatureSettings(value: unknown): SignatureSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid extraction settings.');
  const s = value as Record<string, unknown>;
  if (
    Object.keys(s).some((key) => !Object.hasOwn(defaultSignatureSettings, key)) ||
    Object.keys(s).length !== Object.keys(defaultSignatureSettings).length ||
    !['all', 'edges', 'green'].includes(String(s.method)) ||
    !['defringe', 'trim'].every((key) => typeof s[key] === 'boolean') ||
    typeof s.background !== 'string' ||
    !(s.background === 'auto' || /^#[a-f\d]{6}$/i.test(s.background)) ||
    !['replacement', 'ink'].every(
      (key) =>
        typeof s[key] === 'string' && (s[key] === '' || /^#[a-f\d]{6}$/i.test(s[key] as string)),
    ) ||
    !Number.isFinite(s.tolerance) ||
    Number(s.tolerance) < 1 ||
    Number(s.tolerance) > 60 ||
    !Number.isFinite(s.softness) ||
    Number(s.softness) < 0 ||
    Number(s.softness) > 30 ||
    !Number.isInteger(s.padding) ||
    Number(s.padding) < 0 ||
    Number(s.padding) > 100
  )
    throw new Error(
      'Choose valid background colors, tolerance 1–60, softness 0–30 and padding 0–100.',
    );
  return s as SignatureSettings;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function extractSignature(
  source: Uint8Array,
  width: number,
  height: number,
  settings: SignatureSettings,
) {
  signatureGrid(width, height);
  const s = parseSignatureSettings(settings);
  if (source.length !== width * height * 4) throw new Error('Invalid signature pixels.');
  const samples: number[][] = [[], [], []];
  const sample = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if (source[i + 3]! < 128) return;
    for (let c = 0; c < 3; c++) samples[c]!.push(source[i + c]!);
  };
  for (let i = 0; i <= 32; i++) {
    const x = Math.round(((width - 1) * i) / 32),
      y = Math.round(((height - 1) * i) / 32);
    sample(x, 0);
    sample(x, height - 1);
    sample(0, y);
    sample(width - 1, y);
  }
  const target =
    s.background !== 'auto'
      ? rgb(s.background)
      : s.method === 'green'
        ? [0, 255, 0]
        : samples.map(
            (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 255,
          );
  const threshold = s.tolerance * 2.55,
    feather = s.softness * 2.55;
  const count = width * height,
    mask = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    const i = p * 4;
    const distance =
      Math.hypot(
        source[i]! - target[0]!,
        source[i + 1]! - target[1]!,
        source[i + 2]! - target[2]!,
      ) / Math.sqrt(3);
    mask[p] = feather
      ? Math.max(0, Math.min(1, (distance - threshold) / feather))
      : Number(distance > threshold);
  }
  if (s.method === 'edges') {
    const visited = new Uint8Array(count),
      queue = new Uint32Array(count);
    let head = 0,
      tail = 0;
    const visit = (p: number) => {
      if (!visited[p] && (mask[p]! < 1 || source[p * 4 + 3] === 0)) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };
    for (let x = 0; x < width; x++) {
      visit(x);
      visit((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      visit(y * width);
      visit(y * width + width - 1);
    }
    while (head < tail) {
      const p = queue[head++]!,
        x = p % width;
      if (x) visit(p - 1);
      if (x + 1 < width) visit(p + 1);
      if (p >= width) visit(p - width);
      if (p + width < count) visit(p + width);
    }
    for (let p = 0; p < count; p++) if (!visited[p]) mask[p] = 1;
  }
  const pixels = new Uint8Array(source.length),
    ink = s.ink ? rgb(s.ink) : null;
  let left = width,
    top = height,
    right = -1,
    bottom = -1,
    removed = 0;
  for (let p = 0; p < count; p++) {
    const i = p * 4,
      alpha = Math.round(source[i + 3]! * mask[p]!);
    pixels[i + 3] = alpha;
    if (source[i + 3]! && alpha < source[i + 3]!) removed++;
    if (!alpha) continue;
    left = Math.min(left, p % width);
    right = Math.max(right, p % width);
    top = Math.min(top, Math.floor(p / width));
    bottom = Math.max(bottom, Math.floor(p / width));
    for (let c = 0; c < 3; c++)
      pixels[i + c] = ink
        ? ink[c]!
        : Math.round(
            Math.max(
              0,
              Math.min(
                255,
                s.defringe && mask[p]! < 1
                  ? (source[i + c]! - target[c]! * (1 - mask[p]!)) / mask[p]!
                  : source[i + c]!,
              ),
            ),
          );
  }
  if (right < left)
    throw new Error(
      'No foreground remains. Lower the tolerance or choose a different background color.',
    );
  if (s.trim) {
    left = Math.max(0, left - s.padding);
    top = Math.max(0, top - s.padding);
    right = Math.min(width - 1, right + s.padding);
    bottom = Math.min(height - 1, bottom + s.padding);
  } else {
    left = top = 0;
    right = width - 1;
    bottom = height - 1;
  }
  const w = right - left + 1,
    h = bottom - top + 1,
    output = new Uint8Array(w * h * 4),
    replacement = s.replacement ? rgb(s.replacement) : null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const from = ((y + top) * width + x + left) * 4,
        to = (y * w + x) * 4,
        alpha = pixels[from + 3]! / 255;
      for (let c = 0; c < 3; c++)
        output[to + c] = replacement
          ? Math.round(pixels[from + c]! * alpha + replacement[c]! * (1 - alpha))
          : pixels[from + c]!;
      output[to + 3] = replacement ? 255 : pixels[from + 3]!;
    }
  return {
    pixels: output,
    width: w,
    height: h,
    background: '#' + target.map((n) => n.toString(16).padStart(2, '0')).join(''),
    removed: Math.round((removed * 100) / count),
  };
}
