export const categoryNames: Record<string, string> = {
  pdf: 'PDF tools',
  images: 'Image tools',
  text: 'Text tools',
  files: 'File tools',
  developer: 'Developer tools',
  data: 'Data tools',
  design: 'Design tools',
  utilities: 'Utilities',
  business: 'Business tools',
  media: 'Audio and video tools',
  workflows: 'Workflows and on-device AI',
};

// Most-used first, as the owner's estimate: the site keeps no usage data to rank from.
export const categoryOrder = [
  'pdf',
  'images',
  'utilities',
  'text',
  'files',
  'business',
  'developer',
  'data',
  'design',
  'workflows',
  'security',
  'media',
  'social',
];

export const byCategoryOrder = (a: string, b: string) =>
  categoryOrder.indexOf(a) - categoryOrder.indexOf(b);

export const hubs = {
  pdf: {
    title: 'Private PDF tools that run on your device | Kitolune',
    intro:
      'Merge, split, rotate, reorder and convert PDFs on this device. Each tool lists its file limits, and encrypted PDFs are refused rather than bypassed.',
  },
  images: {
    title: 'Private image tools that run on your device | Kitolune',
    intro:
      'Compress, resize, convert and crop images in your browser, and frame them for social posts. Free, with no account.',
  },
  text: {
    title: 'Private text tools that run on your device | Kitolune',
    intro:
      'Count words and characters, clean up pasted text, sort lines, compare versions and change case on your device. Free, with no account.',
  },
  files: {
    title: 'Private file tools that run on your device | Kitolune',
    intro:
      'Create and open ZIP files, compare files, and check a file type, checksum or size on your device. Free, with no account.',
  },
  developer: {
    title: 'Private developer tools that run on your device | Kitolune',
    intro:
      'Format and validate JSON, encode and decode Base64 and URLs, decode JWTs, test regexes and generate UUIDs on your device. Free, with no account.',
  },
  data: {
    title: 'CSV, TSV and JSON Tools for Data Cleanup | Kitolune',
    intro:
      'Analyze and merge CSV files, reorder columns, change delimiters, and convert between CSV, TSV and JSON. All processing stays on your device.',
  },
  design: {
    title: 'Private design tools that run on your device | Kitolune',
    intro:
      'Pick colors and generate CSS gradients, shadows, border radii, clamp values and type scales on your device. Free, with no account.',
  },
  utilities: {
    title: 'Private everyday utilities and converters | Kitolune',
    intro:
      'Unit converters, percentage, age, date, loan and tip calculators, and other small everyday helpers that run on your device. Free, with no account.',
  },
  media: {
    title: 'Private audio and video tools in your browser | Kitolune',
    intro:
      'Trim, fade, normalize, join and convert audio, generate test tones, and pull frames and thumbnails from video. Everything is decoded on your device; nothing is uploaded.',
  },
  business: {
    title: 'Private business calculators and documents | Kitolune',
    intro:
      'Pricing, marketing and finance calculators, plus invoices and other business documents made on this device.',
  },
} as const;
export type HubCategory = keyof typeof hubs;
