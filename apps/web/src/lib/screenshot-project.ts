import { frameInsets } from './screenshot-composition';

export const annotationKinds = [
  'arrow',
  'line',
  'rectangle',
  'ellipse',
  'highlight',
  'blur',
  'pixelate',
  'pen',
  'text',
  'step',
] as const;
// Kinds drawn as a box sized by width and height.
export const boxKinds: readonly Annotation['kind'][] = [
  'rectangle',
  'ellipse',
  'highlight',
  'blur',
  'pixelate',
];
// Kinds drawn from (x, y) to (x + width, y + height); width and height may be negative.
export const lineKinds: readonly Annotation['kind'][] = ['arrow', 'line'];
export const frameKinds = [
  'none',
  'browser',
  'browser-dark',
  'desktop',
  'desktop-dark',
  'glass',
  'glass-dark',
  'outline',
  'border',
  'border-dark',
  'polaroid',
  'phone',
  'laptop',
  'tablet',
  'terminal',
  'stack',
  'neon',
  'tape',
] as const;
export const backgroundKinds = [
  'solid',
  'gradient',
  'radial',
  'mesh',
  'conic',
  'aurora',
  'streaks',
  'blurred',
  'transparent',
] as const;
export const textureKinds = ['none', 'grain', 'grid', 'dots', 'lines'] as const;
export type Annotation = {
  id: string;
  kind: (typeof annotationKinds)[number];
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  color: string;
  size: number;
  // Pen strokes: x, y pairs in canvas percent.
  points?: number[];
};
export type ScreenshotDesign = {
  width: number;
  height: number;
  background: (typeof backgroundKinds)[number];
  color: string;
  secondary: string;
  padding: number;
  radius: number;
  shadow: number;
  frame: (typeof frameKinds)[number];
  frameTitle: string;
  gradientAngle: number;
  texture: (typeof textureKinds)[number];
  // Optional headline band above or below the screenshot, for store and social posts.
  headline: string;
  headlineColor: string;
  headlinePosition: 'top' | 'bottom';
  watermark: string;
  reflection: boolean;
  textureAmount: number;
  imageScale: number;
  offsetX: number;
  offsetY: number;
  tilt: number;
  rotateX: number;
  rotateY: number;
  shadowColor: string;
  shadowOpacity: number;
  shadowOffset: number;
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  turn: number;
  crop: { left: number; top: number; right: number; bottom: number };
  annotations: Annotation[];
};
export const defaultScreenshot: ScreenshotDesign = {
  width: 1600,
  height: 1000,
  background: 'streaks',
  color: '#ef233c',
  secondary: '#3a86ff',
  padding: 100,
  radius: 18,
  shadow: 28,
  frame: 'browser',
  turn: 0,
  crop: { left: 0, top: 0, right: 0, bottom: 0 },
  annotations: [],
  frameTitle: '',
  headline: '',
  headlineColor: '#ffffff',
  headlinePosition: 'top',
  watermark: '',
  reflection: false,
  gradientAngle: 135,
  texture: 'none',
  textureAmount: 12,
  imageScale: 1,
  offsetX: 0,
  offsetY: 0,
  tilt: 0,
  rotateX: 0,
  rotateY: 0,
  shadowColor: '#000000',
  shadowOpacity: 27,
  shadowOffset: 28 / 3,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
};

const color = (v: unknown): v is string => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v);
const number = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

export function parseScreenshotDesign(value: unknown): ScreenshotDesign {
  const input = value as Partial<ScreenshotDesign> | null;
  if (
    !input ||
    ![
      'width',
      'height',
      'background',
      'color',
      'secondary',
      'padding',
      'radius',
      'shadow',
      'frame',
      'turn',
      'crop',
      'annotations',
    ].every((key) => Object.hasOwn(input, key))
  )
    throw new Error('This project is missing screenshot composition settings.');
  // Version-1 projects predate finishing controls; missing fields keep their original neutral rendering.
  const v = input && {
    ...defaultScreenshot,
    ...input,
    shadowOffset:
      input.shadowOffset ??
      (typeof input.shadow === 'number' ? input.shadow / 3 : defaultScreenshot.shadowOffset),
  };
  if (
    !v ||
    !Number.isInteger(v.width) ||
    !Number.isInteger(v.height) ||
    !number(v.width, 128, 4096) ||
    !number(v.height, 128, 4096) ||
    v.width * v.height > 16_000_000 ||
    !backgroundKinds.includes(v.background) ||
    !color(v.color) ||
    !color(v.secondary) ||
    !number(v.padding, 0, Math.min(v.width, v.height) * 0.4) ||
    !number(v.radius, 0, 120) ||
    !number(v.shadow, 0, 100) ||
    !frameKinds.includes(v.frame) ||
    v.height - 2 * v.padding - frameInsets(v.frame).top - frameInsets(v.frame).bottom < 1 ||
    v.width - 2 * v.padding - 2 * frameInsets(v.frame).side < 1 ||
    !number(v.gradientAngle, 0, 360) ||
    !textureKinds.includes(v.texture) ||
    typeof v.headline !== 'string' ||
    v.headline.length > 120 ||
    !color(v.headlineColor) ||
    !['top', 'bottom'].includes(v.headlinePosition) ||
    typeof v.watermark !== 'string' ||
    v.watermark.length > 60 ||
    typeof v.reflection !== 'boolean' ||
    !number(v.textureAmount, 0, 40) ||
    !number(v.imageScale, 0.3, 1.6) ||
    !number(v.offsetX, -60, 60) ||
    !number(v.offsetY, -60, 60) ||
    !number(v.tilt, -45, 45) ||
    !number(v.rotateX, -45, 45) ||
    !number(v.rotateY, -45, 45) ||
    !color(v.shadowColor) ||
    !number(v.shadowOpacity, 0, 60) ||
    !number(v.shadowOffset, 0, 80) ||
    !number(v.brightness, 50, 150) ||
    !number(v.contrast, 50, 150) ||
    !number(v.saturation, 0, 200) ||
    !number(v.grayscale, 0, 100) ||
    typeof v.frameTitle !== 'string' ||
    v.frameTitle.length > 80 ||
    ![0, 90, 180, 270].includes(v.turn) ||
    !v.crop ||
    !['left', 'right', 'top', 'bottom'].every((k) =>
      number(v.crop[k as keyof typeof v.crop], 0, 90),
    ) ||
    v.crop.left + v.crop.right >= 95 ||
    v.crop.top + v.crop.bottom >= 95 ||
    !Array.isArray(v.annotations) ||
    v.annotations.length > 100
  )
    throw new Error('Invalid studio settings. Use a canvas up to 4096 pixels / 16 million pixels.');
  const ids = new Set<string>();
  for (const a of v.annotations) {
    if (
      !a ||
      typeof a.id !== 'string' ||
      a.id.length > 80 ||
      ids.has(a.id) ||
      !annotationKinds.includes(a.kind) ||
      !number(a.x, 0, 100) ||
      !number(a.y, 0, 100) ||
      !(lineKinds.includes(a.kind)
        ? number(a.width, -100, 100) &&
          number(a.height, -100, 100) &&
          Math.abs(a.width) + Math.abs(a.height) >= 0.5
        : number(a.width, 0.5, 100) && number(a.height, 0.5, 100)) ||
      (a.points !== undefined &&
        (a.kind !== 'pen' ||
          !Array.isArray(a.points) ||
          a.points.length > 1000 ||
          a.points.length % 2 !== 0 ||
          !a.points.every((p) => number(p, 0, 100)))) ||
      (a.kind === 'pen' && !(a.points && a.points.length >= 4)) ||
      !number(a.size, 12, 120) ||
      !color(a.color) ||
      typeof a.text !== 'string' ||
      a.text.length > 200
    )
      throw new Error('Invalid annotation. Use up to 100 layers and 200 characters per label.');
    ids.add(a.id);
  }
  return structuredClone(v);
}

export type ScreenshotProject = { version: 1; design: ScreenshotDesign; image: string };
export function parseScreenshotProject(text: string): ScreenshotProject {
  if (text.length > 29_000_000) throw new Error('This project exceeds 29 MB.');
  let v: Partial<ScreenshotProject> | null;
  try {
    v = JSON.parse(text) as Partial<ScreenshotProject> | null;
  } catch {
    throw new Error('Choose a valid Kitolune Screenshot Studio JSON project.');
  }
  if (
    !v ||
    v.version !== 1 ||
    typeof v.image !== 'string' ||
    !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v.image)
  )
    throw new Error('Choose a Kitolune Screenshot Studio project.');
  return { version: 1, design: parseScreenshotDesign(v.design), image: v.image };
}

export function screenshotMime(bytes: Uint8Array): 'image/png' | 'image/jpeg' | 'image/webp' {
  const dimensions = (w: number, h: number) => {
    if (!w || !h || w > 8192 || h > 8192 || w * h > 16_000_000)
      throw new Error('The image exceeds 8192 pixels / 16 million pixels.');
  };
  if (bytes.length >= 24 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = view.getUint32(16),
      h = view.getUint32(20);
    dimensions(w, h);
    const viewLength = bytes.byteLength;
    for (let offset = 8; offset + 12 <= viewLength;) {
      const size = view.getUint32(offset);
      if (String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)) === 'acTL')
        throw new Error('Animated PNG is not supported. Choose a still image.');
      if (size > viewLength - offset - 12) break;
      offset += size + 12;
    }
    return 'image/png';
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let offset = 2; offset + 4 <= bytes.length;) {
      if (bytes[offset] !== 255) break;
      const marker = bytes[offset + 1]!;
      if (marker === 255) {
        offset++;
        continue;
      }
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const size = view.getUint16(offset + 2);
      if (size < 2 || size > bytes.length - offset - 2) break;
      if (
        [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
          marker,
        ) &&
        size >= 7
      ) {
        dimensions(view.getUint16(offset + 7), view.getUint16(offset + 5));
        return 'image/jpeg';
      }
      offset += 2 + size;
    }
    throw new Error('This JPEG has no readable image dimensions.');
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP'
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const type = String.fromCharCode(...bytes.subarray(offset, offset + 4));
      const size = view.getUint32(offset + 4, true),
        p = offset + 8;
      if (size > bytes.length - p) break;
      if (type === 'VP8X' && size >= 10) {
        if (bytes[p]! & 2) throw new Error('Animated WebP is not supported. Choose a still image.');
        dimensions(
          1 + bytes[p + 4]! + (bytes[p + 5]! << 8) + (bytes[p + 6]! << 16),
          1 + bytes[p + 7]! + (bytes[p + 8]! << 8) + (bytes[p + 9]! << 16),
        );
        return 'image/webp';
      }
      if (type === 'VP8 ' && size >= 10) {
        dimensions(view.getUint16(p + 6, true) & 0x3fff, view.getUint16(p + 8, true) & 0x3fff);
        return 'image/webp';
      }
      if (type === 'VP8L' && size >= 5 && bytes[p] === 0x2f) {
        const b = view.getUint32(p + 1, true);
        dimensions((b & 0x3fff) + 1, ((b >>> 14) & 0x3fff) + 1);
        return 'image/webp';
      }
      offset = p + size + (size % 2);
    }
    throw new Error('This WebP has no readable image dimensions.');
  }
  throw new Error(
    'Choose a valid PNG, JPEG or WebP image. SVG and animated formats are not supported.',
  );
}
