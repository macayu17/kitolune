import type { ToolDefinition } from './schema';

export const exportTools: ToolDefinition[] = [
  {
    id: 'pdf-to-images',
    route: '/pdf/pdf-to-images/',
    category: 'pdf',
    title: 'PDF to images',
    priority: 'P0',
    status: 'implemented',
    inputMime: ['application/pdf'],
    outputMime: ['image/png', 'image/jpeg', 'image/webp', 'image/tiff', 'application/zip'],
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'visually-faithful',
    indexable: false,
    safetyNotes: [
      'Pages are rendered in a local worker. The PDF is not uploaded or overwritten.',
      'Encrypted PDFs are refused.',
    ],
    limitations: [
      'One PDF, up to 32 MiB and 24 exported pages. DPI is 72, 150, or 300.',
      'A page edge cannot exceed 4096 pixels, and one export stays under 12 million pixels.',
      'PNG can keep a transparent background. JPEG and WebP have white backgrounds. WebP export requires a browser that can encode it.',
      'TIFF exports uncompressed RGB with a white background. One export can contain up to 32 MiB of TIFF pixel data.',
      'Annotations and form appearances are drawn into the image. One image downloads directly. Several download in a ZIP.',
      'The PDF Studio pack loads from this site when needed.',
    ],
    seo: {
      title: 'PDF to images privately | Kitolune',
      description:
        'Render PDF pages to PNG, JPEG, WebP, or TIFF on this device. Choose the pages and DPI, then download the images.',
      canonicalPath: '/pdf/pdf-to-images/',
    },
  },
  {
    id: 'extract-pdf-text',
    route: '/pdf/extract-text/',
    category: 'pdf',
    title: 'Extract text',
    priority: 'P0',
    status: 'implemented',
    inputMime: ['application/pdf'],
    outputMime: ['text/plain'],
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'best-effort',
    indexable: false,
    safetyNotes: [
      'Text is read in a local worker. The PDF is not uploaded or overwritten.',
      'Encrypted PDFs are refused.',
    ],
    limitations: [
      'One PDF, up to 32 MiB and 100 pages in one extract.',
      'Only the existing text layer is read. A page with no text is marked as a possible scan.',
      'Reading order follows the PDF text layer and can differ from the visual order.',
      'The result is a text file named kitolune-text.txt. Nothing downloads until you choose it.',
      'The PDF Studio pack loads from this site when needed.',
    ],
    seo: {
      title: 'Extract text privately | Kitolune',
      description:
        'Copy the text layer from a PDF on this device. Scanned pages are labeled when they have no text.',
      canonicalPath: '/pdf/extract-text/',
    },
  },
];
