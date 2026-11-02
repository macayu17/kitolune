import type { ToolDefinition } from './schema';

const sharedSafety = [
  'The file is processed in a local worker. It is not uploaded or overwritten.',
  'Encrypted PDFs are refused.',
];

const copiedLimits = [
  'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
  'Pages are copied without rasterizing, so text stays selectable. This is not a secure deletion of hidden data.',
  'Document-level bookmarks, attachments, form behavior, and signature validity are not rebuilt.',
  'Desktop limits are provisional. Physical mobile and Safari verification remains open.',
];

function tool(
  id: string,
  route: string,
  title: string,
  description: string,
  limitations: string[],
  inputMime: string[] = ['application/pdf'],
  safetyNotes: string[] = sharedSafety,
): ToolDefinition {
  return {
    id,
    route,
    category: 'pdf',
    title,
    priority: 'P0',
    status: 'implemented',
    inputMime,
    outputMime: ['application/pdf'],
    engineId: 'pdf-lib',
    requiredPack: 'merge-pdf',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'structure-preserving',
    indexable: false,
    safetyNotes,
    limitations,
    seo: { title: `${title} privately | Kitolune`, description, canonicalPath: route },
  };
}

export const pageTools: ToolDefinition[] = [
  tool(
    'extract-pdf-pages',
    '/pdf/extract/',
    'Extract pages',
    'Copy the pages you name, in that order, into one new PDF on this device.',
    [
      ...copiedLimits,
      'Enter pages and ranges such as 3, 1-2. Each page can be listed once. The typed order is the result order.',
    ],
  ),
  tool(
    'delete-pdf-pages',
    '/pdf/delete-pages/',
    'Delete pages',
    'Leave out the pages you name and download the pages that remain.',
    [
      ...copiedLimits,
      'At least one page must remain. The list shows exactly which pages will be kept before you download.',
    ],
  ),
  tool(
    'reorder-pdf',
    '/pdf/reorder/',
    'Reorder pages',
    'Drag pages, or move them with the keyboard, and download every page in the new order.',
    [
      ...copiedLimits,
      'Every page stays in the file exactly once. Drag a row or use the move buttons.',
    ],
  ),
  tool(
    'reverse-pdf-pages',
    '/pdf/reverse-pdf-pages/',
    'Reverse pages',
    'Put the last page first and keep every page in the PDF.',
    copiedLimits,
  ),
  tool(
    'duplicate-pdf-pages',
    '/pdf/duplicate-pdf-pages/',
    'Duplicate pages',
    'Repeat selected pages and keep the others in place.',
    [
      ...copiedLimits,
      'Choose 1 to 9 extra copies of each selected page. The result cannot exceed 1,000 pages.',
    ],
  ),
  tool(
    'images-to-pdf',
    '/pdf/images-to-pdf/',
    'Images to PDF',
    'Place PNG or JPEG images into a PDF, one image per page, without stretching them.',
    [
      'Up to 20 images, 32 MiB each. PNG and JPEG only. The PDF can be up to 64 MiB.',
      'Each image keeps its aspect ratio. The long edge is at most 11 inches, and smaller images stay smaller.',
      'Margins are none, narrow, or wide. Images are not recompressed beyond what the PDF stores.',
      'This does not accept HEIC, WebP, or SVG.',
    ],
    ['image/png', 'image/jpeg'],
    ['Images are placed in a local worker. They are not uploaded.'],
  ),
  tool(
    'watermark-pdf',
    '/pdf/watermark/',
    'Watermark PDF',
    'Draw a short text watermark on the pages you choose.',
    [
      'One PDF, up to 32 MiB and 1,000 pages. The text is one line of 1 to 80 characters.',
      'Placement is center, top, or bottom, horizontal or tilted 30 or 45 degrees, in three strengths.',
      'The mark is drawn onto the existing pages. It does not flatten annotations or sign the file.',
      'An image watermark is not part of this tool.',
    ],
  ),
  tool(
    'page-numbers-pdf',
    '/pdf/page-numbers/',
    'Page numbers',
    'Add a page number to every page, starting at the number you choose.',
    [
      'One PDF, up to 32 MiB and 1,000 pages. Numbers use a standard Helvetica font.',
      'Positions are bottom center, bottom right, or top right. Formats are 1, 1 / N, and Page 1.',
      'The starting number is a whole number from 1 to 9999. Existing page text stays in the file.',
      'Numbers are drawn on the page. They are not a separate header template.',
    ],
  ),
];
