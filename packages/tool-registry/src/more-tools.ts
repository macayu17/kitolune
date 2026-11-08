import type { ToolDefinition } from './schema';

function tool(
  id: string,
  route: string,
  title: string,
  description: string,
  limitations: string[],
  priority: 'P0' | 'P1' | 'P2' = 'P1',
): ToolDefinition {
  return {
    id,
    route,
    category: 'pdf',
    title,
    priority,
    status: 'implemented',
    inputMime: ['application/pdf'],
    outputMime: ['application/pdf'],
    engineId: 'pdf-lib',
    requiredPack: 'merge-pdf',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'best-effort',
    indexable: false,
    safetyNotes: [
      'The file stays in a local worker. It is not uploaded or overwritten.',
      'Encrypted PDFs are refused.',
    ],
    limitations,
    seo: { title: `${title} privately | Kitolune`, description, canonicalPath: route },
  };
}

const local = [
  'One PDF, up to 32 MiB and 1,000 pages, unless a tool says otherwise.',
  'Tested in desktop browsers. Very large files may be slow or fail on phones.',
];

export const moreTools: ToolDefinition[] = [
  tool(
    'pdf-metadata',
    '/pdf/pdf-metadata/',
    'PDF metadata',
    'Read the title, author, and dates stored in a PDF.',
    [...local, 'The values are shown before you download a text report.'],
  ),
  tool(
    'pdf-page-size',
    '/pdf/pdf-page-size/',
    'Page size',
    'See the point size and rotation of each page.',
    [...local, 'Sizes come from the page box, not from a printed measurement.'],
  ),
  tool(
    'pdf-word-count',
    '/pdf/pdf-word-count/',
    'Word count',
    'Count words in the text layer of the first 40 pages.',
    [...local, 'Scanned pages with no text layer count as zero words. This is not OCR.'],
    'P1',
  ),
  tool(
    'pdf-font-inspector',
    '/pdf/pdf-font-inspector/',
    'Font inspector',
    'List the font names stored in the PDF.',
    [...local, 'Only fonts the file names are listed.'],
  ),
  tool('pdf-outline', '/pdf/pdf-outline/', 'Outline', 'Read the top-level bookmarks.', [
    ...local,
    'Nested bookmarks after the first level are not expanded.',
  ]),
  tool('pdf-margins', '/pdf/pdf-margins/', 'Add margins', 'Add an even margin around every page.', [
    ...local,
    'The preview shows the page inside the new margin.',
  ]),
  tool(
    'booklet-pdf',
    '/pdf/booklet-pdf/',
    'Booklet',
    'Lay pages onto landscape sheets for a simple saddle booklet.',
    [...local, 'Blank slots pad the last sheet. This is not a print-shop imposition.'],
  ),
  tool(
    'alternate-mix-pdf',
    '/pdf/alternate-mix-pdf/',
    'Alternate pages',
    'Interleave two PDFs, one page from each.',
    [...local, 'The order is file 1 page 1, file 2 page 1, and so on.'],
  ),
  tool(
    'sign-pdf',
    '/pdf/sign-pdf/',
    'Visual signature',
    'Add a typed signature with a line under it, on the last page or every page.',
    [
      ...local,
      'This is drawn text in a standard font, placed near the bottom of the page. It is not a cryptographic or legally verified signature.',
    ],
  ),
  tool('flatten-pdf', '/pdf/flatten-pdf/', 'Flatten form', 'Draw form values into the page.', [
    ...local,
    'A PDF with no form fields is refused.',
  ]),
  tool(
    'insert-blank-pdf',
    '/pdf/insert-blank-pdf/',
    'Insert blank pages',
    'Add 1 to 3 blank pages at the start or the end.',
    [...local, 'The blank pages match the first page size.'],
  ),
  tool(
    'remove-blank-pdf-pages',
    '/pdf/remove-blank-pdf-pages/',
    'Remove blank pages',
    'Find pages that look blank, then remove them when you confirm.',
    [
      ...local,
      'Only the first 30 pages are checked. A nearly white page is treated as blank. This is not secure deletion.',
    ],
  ),
  tool(
    'split-pdf-by-size',
    '/pdf/split-pdf-by-size/',
    'Split by size',
    'Pack pages into parts under a size you choose.',
    [...local, 'Up to 200 pages and 100 parts. One oversized page stays in its own part.'],
  ),
  tool(
    'pdf-grayscale-preview',
    '/pdf/pdf-grayscale-preview/',
    'Grayscale preview',
    'Look at the pages in grayscale without changing the file.',
    [...local, 'Nothing is exported. The original file stays in color.'],
  ),
  tool(
    'compare-pdfs',
    '/pdf/compare-pdfs/',
    'Compare PDF text',
    'See which of the first 20 pages have different text.',
    [...local, 'The comparison uses the text layer. It is not a visual diff.'],
  ),
  tool(
    'compress-pdf',
    '/pdf/compress-pdf/',
    'Compress PDF',
    'Recompress supported JPEG photos and keep the text and page size.',
    [
      ...local,
      'Plain color and grayscale JPEG photos are recompressed. A long edge above 1600 pixels is reduced to 1600. Text, vectors, and page boxes stay.',
      'Masked, CMYK, PNG, and other non-JPEG images are left unchanged. Up to 60 large JPEGs are considered.',
      'If the result is not smaller, no download is offered and the original file is unchanged.',
    ],
  ),
  tool('repair-pdf', '/pdf/repair-pdf/', 'Repair PDF', 'Open a PDF and save a fresh copy.', [
    ...local,
    'This rebuilds the file with the local editor. It cannot recover a truncated download.',
  ]),
  tool(
    'edit-pdf-info',
    '/pdf/edit-pdf-info/',
    'Edit PDF info',
    'Set the title, author, subject, and keywords.',
    [...local, 'This changes the info dictionary. It does not remove hidden metadata.'],
  ),
  tool(
    'pdf-to-markdown',
    '/pdf/pdf-to-markdown/',
    'PDF to Markdown',
    'Turn the text layer into simple Markdown.',
    [...local, 'Headings and layout are not reconstructed. Scans stay empty.'],
  ),
  {
    ...tool('png-to-pdf', '/pdf/png-to-pdf/', 'PNG to PDF', 'Place PNG images on PDF pages.', [
      ...local,
      'PNG only. Transparency is kept on a transparent page background when the image has it.',
    ]),
    inputMime: ['image/png'],
  },
  {
    ...tool('jpg-to-pdf', '/pdf/jpg-to-pdf/', 'JPG to PDF', 'Place JPEG images on PDF pages.', [
      ...local,
      'JPEG only.',
    ]),
    inputMime: ['image/jpeg'],
  },
  {
    ...tool('webp-to-pdf', '/pdf/webp-to-pdf/', 'WebP to PDF', 'Draw WebP images into a PDF.', [
      ...local,
      'The browser decodes the WebP, then the PDF stores a PNG.',
    ]),
    inputMime: ['image/webp'],
  },
  tool('pdf-to-png', '/pdf/pdf-to-png/', 'PDF to PNG', 'Render pages as PNG images.', [
    ...local,
    'Up to 24 pages. One image downloads directly. Several download as a ZIP.',
  ]),
  tool('pdf-to-jpg', '/pdf/pdf-to-jpg/', 'PDF to JPG', 'Render pages as JPEG images.', [
    ...local,
    'JPEG is not transparent. Up to 24 pages.',
  ]),
  tool(
    'invoice-pdf',
    '/pdf/invoice-pdf/',
    'Invoice',
    'Design an itemized invoice with parties, dates, totals and multi-page PDF export.',
    [
      ...local,
      'Western European text only. Unsupported characters are rejected without removing them. Projects remain ephemeral unless explicitly downloaded.',
    ],
  ),
];
