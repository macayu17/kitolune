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
    outputMime: ['application/pdf', 'text/plain'],
    limitations: [
      'Pages with existing selectable text keep that layer. Image-only pages receive OCR.',
      'One unencrypted PDF up to 32 MiB and 1,000 pages. Every page is read at 300 DPI; a long book can take several minutes.',
      'The searchable PDF keeps your original pages unchanged and adds invisible, selectable text over them. A digital signature on the original will no longer validate.',
      'The on-page preview shows the first 20 pages. Characters outside Western European text are saved as "?" in the PDF text layer; the text download keeps them.',
      'Install the OCR and PDF Studio packs from Offline setup to work without a connection.',
      ...common,
    ],
    seo: {
      title: 'OCR PDF and make scans searchable | Kitolune',
      description:
        'Make a scanned PDF searchable on your device. Check the recognized English text and download a searchable PDF or plain text.',
      canonicalPath: '/pdf/ocr-pdf/',
    },
  },
];
