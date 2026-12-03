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

const rows: ToolDefinition[] = [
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
    'PDF page count and size',
    'Count the pages in a PDF and check each page’s size and orientation. Download a text report from your browser.',
    [...local, 'Sizes come from the page box in points. Orientation accounts for page rotation.'],
  ),
  tool(
    'pdf-size-analyzer',
    '/pdf/pdf-size-analyzer/',
    'PDF Size Analyzer',
    'See how much space images, fonts, attachments and page content take up in a PDF. Check the PDF version and download a local report.',
    [
      ...local,
      'Stream sizes describe the current parsed objects. Inline images count as page content.',
    ],
  ),
  tool(
    'pdf-organizer',
    '/pdf/pdf-organizer/',
    'Organize PDF Pages',
    'Reorder, rotate, duplicate or remove PDF pages together. Preview your edits and download a new PDF on your device.',
    [
      ...local,
      'Page images preview the first 36 source pages. Document-wide bookmarks and form behavior may change when pages are copied.',
    ],
  ),
  {
    ...tool(
      'pdf-structure',
      '/pdf/pdf-structure/',
      'PDF Structure Inspector',
      'Check PDF version, encryption, tags, fonts, image color spaces, attachments and annotation types. Download the report from your browser.',
      [
        ...local,
        'Encrypted PDFs show the header and encryption state. Other details require an unlocked document. Image color space counts cover stored image objects.',
      ],
    ),
    outputMime: ['text/plain'],
    safetyNotes: ['The report reads the PDF on this device.'],
  },
  {
    ...tool(
      'extract-pdf-attachments',
      '/pdf/extract-pdf-attachments/',
      'Extract PDF Attachments',
      'Save files embedded in a PDF as a ZIP while keeping their original bytes. The document stays on this device.',
      [
        ...local,
        'Up to 100 attachments and 16 MiB of extracted data. Supports uncompressed and Flate-compressed files. Open only attachments you trust.',
      ],
    ),
    outputMime: ['application/zip'],
  },
  {
    ...tool(
      'extract-pdf-images',
      '/pdf/extract-pdf-images/',
      'Extract PDF Images',
      'Save JPEG and PNG copies of images embedded in a PDF. Export the image objects themselves as a local ZIP.',
      [
        ...local,
        'Up to 60 distinct image objects and 32 MiB of output. Complex color spaces, predictors, masks, and inline images may be skipped.',
      ],
    ),
    outputMime: ['application/zip'],
  },
  {
    ...tool(
      'pdf-screenshot',
      '/pdf/pdf-screenshot/',
      'PDF Screenshot',
      'Capture part of a PDF page as a PNG. Draw the region or set its edges, choose the resolution, and save it locally.',
      [
        ...local,
        'The selected page is rendered at 72, 150 or 300 DPI. Use a lower resolution if a page exceeds the renderer limits.',
      ],
    ),
    outputMime: ['image/png'],
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
  },
  {
    ...tool(
      'pdf-presentation',
      '/pdf/pdf-presentation/',
      'PDF Presentation Mode',
      'Present a local PDF one page at a time with keyboard and touch controls. The PDF stays on your device.',
      [
        ...local,
        'The current page is rendered for presentation. Native full screen depends on browser support.',
      ],
    ),
    outputMime: ['application/pdf'],
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
  },
  {
    ...tool(
      'deskew-pdf',
      '/pdf/deskew-pdf/',
      'Deskew Scanned PDF',
      'Straighten tilted PDF scan pages with a live preview. Set the angle for each page and save a new PDF locally.',
      [
        'One unencrypted PDF up to 32 MiB and 12 pages.',
        'The exported pages are images with white padding. Run OCR PDF afterwards if you need selectable text.',
      ],
    ),
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
  },
  {
    ...tool(
      'pdf-to-csv',
      '/pdf/pdf-to-csv/',
      'PDF Tables to CSV or Excel',
      'Extract selectable table text from PDF pages into a CSV or Excel workbook. Preview column boundaries before saving locally.',
      [
        ...local,
        'Choose up to 10 upright pages with a text layer. Set column dividers for the table. Merged cells, drawn borders and formulas are not reconstructed.',
      ],
    ),
    outputMime: ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    engineId: 'pdfium',
    requiredPack: 'pdf-studio',
  },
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
    'View and edit PDF metadata',
    'Read and edit the title, author, subject, and keywords of a PDF. Save a separate copy on your device.',
    [...local, 'This changes the info dictionary. It does not remove hidden metadata.'],
  ),
  tool(
    'pdf-to-markdown',
    '/pdf/pdf-to-markdown/',
    'PDF to Markdown',
    'Turn the text layer into simple Markdown.',
    [...local, 'Headings and layout are not reconstructed. Scans stay empty.'],
  ),
  tool(
    'fill-pdf-form',
    '/pdf/fill-pdf-form/',
    'Fill PDF forms',
    'Type into the text boxes, tick boxes and drop-downs of a fillable PDF form, then save it.',
    [
      ...local,
      'Works with fillable (AcroForm) fields. Printed forms with no fields need Sign PDF instead.',
      'XFA forms and signature fields are not filled. Encrypted PDFs are refused.',
      'Flattening makes the answers permanent page content.',
    ],
  ),
  {
    ...tool(
      'pdf-to-word',
      '/pdf/pdf-to-word/',
      'PDF to Word',
      'Turn the text of a PDF into an editable Word (.docx) document, page by page.',
      [
        ...local,
        'Text and paragraphs are kept. Images, tables, columns and fonts are not rebuilt.',
        'The first 40 pages are converted. Scanned pages have no text and need OCR first.',
      ],
    ),
    outputMime: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
  {
    ...tool(
      'pdf-to-html',
      '/pdf/pdf-to-html/',
      'PDF to HTML',
      'Turn the text of a PDF into a clean, readable HTML page with a section per page.',
      [
        ...local,
        'Paragraphs are kept. Images, tables and the original layout are not rebuilt.',
        'The first 40 pages are converted. Scanned pages have no text and need OCR first.',
      ],
    ),
    outputMime: ['text/html'],
  },
  {
    ...tool(
      'local-pdf-summary',
      '/pdf/summarize-pdf/',
      'Summarize PDF',
      'Pick the key sentences and terms from a PDF on your device, with no AI service or upload.',
      [
        ...local,
        'This is an extractive summary: it quotes the most representative sentences. It does not write new text.',
        'The first 40 pages are read. Scanned pages have no text and need OCR first.',
      ],
    ),
    outputMime: ['text/plain'],
  },
  ...(
    [
      [
        'markdown-to-pdf',
        'Markdown to PDF',
        'Markdown',
        'text/markdown',
        'Headings, lists, links and quotes are laid out as plain text. Images and tables are not drawn.',
      ],
      [
        'html-to-pdf',
        'HTML to PDF',
        'HTML',
        'text/html',
        'Tags are removed and the text is laid out. Styles, images and scripts are not rendered.',
      ],
      [
        'csv-to-pdf',
        'CSV to PDF',
        'CSV',
        'text/csv',
        'Columns are aligned in a fixed-width font. Cells over 28 characters are shortened.',
      ],
    ] as const
  ).map(([id, title, name, mime, note]) => ({
    ...tool(
      id,
      `/pdf/${id}/`,
      title,
      `Paste or open a ${name} file and turn it into letter-size PDF pages on this device.`,
      [
        `Up to 20,000 characters of text after the ${name} is converted, and 100 pages.`,
        note,
        'Characters outside the standard PDF font set are shown as ?.',
      ],
    ),
    inputMime: [mime],
  })),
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

// These read the PDF text layer with PDFium, which ships in the PDF Studio pack.
const textLayerReaders = new Set([
  'pdf-to-markdown',
  'pdf-to-word',
  'pdf-to-html',
  'local-pdf-summary',
]);

export const moreTools: ToolDefinition[] = rows.map((item) =>
  textLayerReaders.has(item.id)
    ? { ...item, engineId: 'pdfium', requiredPack: 'pdf-studio' }
    : item.id === 'pdf-size-analyzer'
      ? { ...item, outputMime: ['text/plain'] }
      : item,
);
