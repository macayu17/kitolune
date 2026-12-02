import { local } from './local-tools';
import type { ToolDefinition } from './schema';

const mime = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
} as const;
const name = { jpg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF', bmp: 'BMP' } as const;
type Format = keyof typeof mime;

const notes: Record<Format, string> = {
  jpg: 'Saved at 90% JPEG quality. Transparent areas become white.',
  png: 'Saved as lossless PNG, which can be larger than the original.',
  webp: 'Saved with this browser’s WebP encoder. Transparency is kept.',
  avif: '',
  bmp: '',
};

// Same-pixel format changes: the browser decodes the file and re-encodes it. Metadata is not copied.
const pairs: Array<[Format, Format, string]> = [
  ['jpg', 'webp', 'Make JPG photos smaller for the web by saving them as WebP.'],
  ['png', 'webp', 'Shrink PNG images by saving them as WebP, keeping transparency.'],
  ['webp', 'jpg', 'Convert WebP images to JPG so any app or website can open them.'],
  ['webp', 'png', 'Convert WebP images to lossless PNG, keeping transparency.'],
  ['avif', 'jpg', 'Convert AVIF images to JPG for apps that cannot open AVIF.'],
  ['avif', 'png', 'Convert AVIF images to lossless PNG, keeping transparency.'],
  ['bmp', 'png', 'Convert large BMP bitmaps to compact, lossless PNG.'],
];

export const imageFormatTools: ToolDefinition[] = pairs.map(([from, to, description]) =>
  local(
    'images',
    `${from}-to-${to}`,
    `${name[from]} to ${name[to]} converter`,
    description,
    `${notes[to]} Metadata such as camera details is not copied.${from === 'avif' ? ' Opening AVIF needs a recent browser.' : ''}`,
    [mime[from]],
    [mime[to]],
  ),
);

const pixelNote =
  'Applied to every pixel in this browser and saved as PNG. Metadata is not copied.';

// [id, title, description, extra limitation]
const effects: Array<[string, string, string, string?]> = [
  [
    'sepia-filter',
    'Sepia filter',
    'Give a photo a warm, old-fashioned sepia tone, at the strength you choose.',
  ],
  [
    'invert-image',
    'Invert image colors',
    'Turn an image into its negative by inverting every color.',
  ],
  [
    'threshold-image',
    'Black and white threshold',
    'Turn an image into pure black and white at a brightness cut-off you choose.',
  ],
  [
    'posterize-image',
    'Posterize image',
    'Reduce an image to a few flat color levels for a poster or pop-art look.',
  ],
  [
    'solarize-image',
    'Solarize image',
    'Invert the bright parts of an image for the classic darkroom solarization effect.',
  ],
  [
    'gamma-correction',
    'Gamma correction',
    'Brighten dark images or deepen washed-out ones by adjusting the gamma.',
    'Values above 1 brighten the mid-tones; below 1 darken them.',
  ],
  [
    'hue-shift',
    'Hue shift',
    'Rotate every color in an image around the color wheel while keeping brightness.',
  ],
  [
    'vignette-effect',
    'Vignette effect',
    'Darken the edges of a photo to draw attention to the center.',
  ],
  [
    'film-grain',
    'Film grain effect',
    'Add random analog film grain to a photo.',
    'The grain is random, so each run differs slightly.',
  ],
  ['emboss-image', 'Emboss image', 'Give an image a raised, embossed relief look.'],
  [
    'edge-detection',
    'Edge detection',
    'Find the outlines in an image and draw them as dark lines on white (Sobel filter).',
  ],
  [
    'duotone-generator',
    'Duotone effect',
    'Recolor a photo in two tones: a shadow color you pick and white.',
  ],
];

export const imageEffectTools: ToolDefinition[] = effects.map(([id, title, description, extra]) =>
  local(
    'images',
    id,
    title,
    description,
    extra ? `${pixelNote} ${extra}` : pixelNote,
    ['image/png', 'image/jpeg', 'image/webp'],
    ['image/png'],
  ),
);
