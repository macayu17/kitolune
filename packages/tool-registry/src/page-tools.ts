import type { ToolDefinition } from './schema';

const sharedSafety = [
  'The file is processed in a local worker. It is not uploaded or overwritten.',
  'Encrypted PDFs are refused.',
];

const copiedLimits = [
  'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
  'Pages are copied without rasterizing, so text stays selectable. This is not a secure deletion of hidden data.',
  'Document-level bookmarks, attachments, form behavior, and signature validity are not rebuilt.',
  'Tested in desktop browsers. Very large files may be slow or fail on phones.',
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
      'Fit the image keeps the aspect ratio and limits the long edge to 11 inches. A4 and Letter can keep the original size or scale it to the page.',
      'Margins are none, narrow, or wide. Direction can follow the image, or stay portrait or landscape on a fixed page.',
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
      'The text uses Helvetica, Times, or Courier, from 8 to 96 points, in gray, ink, or red.',
      'The mark is drawn onto the existing pages. It does not flatten annotations or sign the file.',
      'An image watermark is not part of this tool.',
    ],
  ),
  tool(
    'page-numbers-pdf',
    '/pdf/page-numbers/',
    'Page numbers',
    'Add a page number to the pages you choose, starting at the number you choose.',
    [
      'One PDF, up to 32 MiB and 1,000 pages. Numbers use a standard Helvetica font.',
      'Positions cover the corners and centers. Styles are 1, 1 / N, Page 1, Roman numerals, and A, B, C.',
      'The starting number is a whole number from 1 to 9999. You can number every page or a chosen range.',
      'Numbers are drawn on the page. They are not a separate header template.',
    ],
  ),
  {
    ...tool(
      'crop-pdf',
      '/pdf/crop-pdf/',
      'Crop PDF',
      'Trim the same margin from every edge of the pages you choose.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
        'Margins are a quarter inch, a half inch, or one inch, measured on the stored page box.',
        'This changes the visible crop box. Text and images outside that box stay in the file.',
        'This does not redact, delete, or flatten hidden content.',
        'A cropped edge must leave a page at least 72 points wide and tall.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'resize-pdf',
      '/pdf/resize-pdf/',
      'Resize PDF',
      'Scale the pages you choose, or fit them onto Letter or A4.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
        'Percent sizes scale the page and its content together. Text stays selectable.',
        'Letter and A4 keep the current shape, center the content, and follow a landscape page.',
        'A resized page stays between 72 and 14,400 points on each edge.',
        'This does not re-render the page as an image.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'flip-pdf',
      '/pdf/flip-pdf/',
      'Flip PDF',
      'Mirror the pages you choose from left to right or top to bottom.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
        'A flip mirrors the page content. Text stays selectable.',
        'Annotations may stay where they were.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'split-pdf-in-half',
      '/pdf/split-pdf-in-half/',
      'Split in half',
      'Turn each chosen page into a left and right page, or a top and bottom page.',
      [
        'One PDF, up to 32 MiB. The result can be up to 1,000 pages and 64 MiB.',
        'Each half is a new page showing that part of the original.',
        'The other half is not securely deleted from the embedded page.',
        'A page must be at least 144 points on each edge.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'n-up-pdf',
      '/pdf/n-up-pdf/',
      'Pages per sheet',
      'Place 2 or 4 pages on each sheet without turning them into images.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
        'Two pages use a landscape letter sheet. Four pages use a portrait letter sheet.',
        'Pages keep their shape and are centered in each cell. Text stays selectable.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'pdf-headers-footers',
      '/pdf/pdf-headers-footers/',
      'Headers and footers',
      'Draw one line of text at the top, the bottom, or both.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The text is one line of 1 to 80 characters.',
        'The line is centered in Helvetica. It is drawn on the page, not stored as a template.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'pdf-bates-numbering',
      '/pdf/pdf-bates-numbering/',
      'Bates numbering',
      'Add an increasing number at the bottom right of the pages you choose.',
      [
        'One PDF, up to 32 MiB and 1,000 pages.',
        'The prefix is optional and can contain up to 12 letters, numbers, or hyphens.',
        'The number starts where you choose and is padded to 6 digits.',
        'Numbers are drawn on the page. They are not a certified Bates stamp.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P2',
  },
  {
    ...tool(
      'text-to-pdf',
      '/pdf/text-to-pdf/',
      'Text to PDF',
      'Turn text you type into letter pages on this device.',
      [
        'Up to 20,000 characters and 100 letter pages. The PDF can be up to 64 MiB.',
        'The font is Helvetica. Long lines wrap. Blank lines are kept.',
        'This does not open an existing PDF or preserve rich formatting.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
      ['text/plain'],
      ['The text is turned into a PDF in a local worker. It is not uploaded.'],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'pdf-extract-odd-even',
      '/pdf/pdf-extract-odd-even/',
      'Extract odd or even PDF pages',
      'Pick odd or even pages from a PDF and save them in order. Separate the front and back of a duplex scan on your device.',
      [...copiedLimits, 'Page numbers use document order, starting at 1.'],
    ),
    priority: 'P1',
  },
  {
    ...tool(
      'pdf-add-date',
      '/pdf/pdf-add-date/',
      'Add date to PDF',
      'Stamp a date at the top or bottom of all or selected PDF pages. Preview the stamp before saving a new copy.',
      [
        'One PDF, up to 32 MiB and 1,000 pages. The result can be up to 64 MiB.',
        'The date appears as YYYY-MM-DD. It is drawn as text on the page.',
        'Tested in desktop browsers. Very large files may be slow or fail on phones.',
      ],
    ),
    priority: 'P1',
  },
];
