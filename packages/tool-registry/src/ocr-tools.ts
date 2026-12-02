import type { ToolDefinition } from './schema';

const shared = {
  priority: 'P1',
  status: 'implemented',
  outputMime: ['text/plain'],
  engineId: 'tesseract',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'best-effort',
  indexable: false,
  safetyNotes: [
    'Text is recognized in a local worker. The file and the recognized text are not uploaded.',
    'The OCR engine and English model load from this site the first time, about 7 MB.',
  ],
} satisfies Partial<ToolDefinition>;

const common = [
  'English text only for now. Handwriting is not supported.',
  'Accuracy depends on sharpness and contrast: check names, numbers and amounts.',
  'Tested in desktop Chromium. The first run downloads the engine, about 7 MB.',
];

export const ocrTools: ToolDefinition[] = [
  {
    ...shared,
    id: 'image-to-text',
    route: '/images/image-to-text/',
    category: 'images',
    title: 'Image to text (OCR)',
    inputMime: ['image/png', 'image/jpeg', 'image/webp'],
    limitations: ['One image up to 50 MB.', ...common],
    seo: {
      title: 'Image to text (OCR) privately | Kitolune',
      description:
        'Copy the text out of a photo, screenshot or scanned page with OCR that runs on your device. Nothing is uploaded.',
      canonicalPath: '/images/image-to-text/',
    },
  },
  {
    ...shared,
    id: 'ocr-pdf',
    route: '/pdf/ocr-pdf/',
    category: 'pdf',
    title: 'OCR PDF',
    inputMime: ['application/pdf'],
    limitations: [
      'One PDF; the first 20 pages are read at 300 DPI.',
      'The result is a text file. A searchable PDF is not made yet.',
      ...common,
    ],
    seo: {
      title: 'OCR PDF privately | Kitolune',
      description:
        'Recognize the text in a scanned PDF on your device and copy or download it. No upload and no account.',
      canonicalPath: '/pdf/ocr-pdf/',
    },
  },
];
