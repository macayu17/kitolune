import type { ToolDefinition } from './schema';
import reference from '../../../data/jellykit-tools.json';
import aliases from '../../../data/tool_reference_aliases.json';
import { decodeHTML } from 'entities';

// Backlog cards have no published route until an implementation passes its gates.
const backlog: [string, string, string, string][] = [
  [
    'workflows',
    'local-pdf-summary',
    'On-device PDF summary',
    'Summarize PDF text with an explicitly installed local AI model. Model feasibility and output quality are not yet verified.',
  ],
  [
    'workflows',
    'local-pdf-chat',
    'On-device PDF chat',
    'Ask grounded questions with page references using local AI. No cloud fallback; model support remains under investigation.',
  ],
  [
    'workflows',
    'local-document-search',
    'Local document search',
    'Search selected documents locally. Document indexing and model support are not yet verified.',
  ],
  ['pdf', 'annotate-pdf', 'Annotate PDF', 'Highlight, draw and add comments.'],
  ['pdf', 'fill-pdf-form', 'Fill PDF forms', 'Complete interactive form fields.'],
  ['pdf', 'edit-pdf-text', 'Edit PDF text', 'Change existing text within a document.'],
  [
    'pdf',
    'split-pdf-by-bookmarks',
    'Split by bookmarks',
    'Create a document for each bookmarked section.',
  ],
  ['pdf', 'split-pdf-by-text', 'Split by text', 'Separate documents using text markers.'],
  ['pdf', 'ocr-pdf', 'OCR PDF', 'Recognize text in scanned pages.'],
  ['pdf', 'scan-to-pdf', 'Scan to PDF', 'Capture and straighten document photos.'],
  ['pdf', 'deskew-pdf', 'Deskew scans', 'Straighten tilted scanned pages.'],
  ['pdf', 'word-to-pdf', 'Word to PDF', 'Convert Word documents into PDF.'],
  ['pdf', 'pdf-to-word', 'PDF to Word', 'Export an editable Word document.'],
  ['pdf', 'excel-to-pdf', 'Excel to PDF', 'Turn spreadsheet sheets into PDF pages.'],
  ['pdf', 'pdf-to-excel', 'PDF to Excel', 'Extract tables into a spreadsheet.'],
  ['pdf', 'pptx-to-pdf', 'PowerPoint to PDF', 'Convert presentation slides into PDF.'],
  ['pdf', 'pdf-to-pptx', 'PDF to PowerPoint', 'Export pages to a presentation.'],
  ['pdf', 'html-to-pdf', 'HTML to PDF', 'Convert HTML content into a document.'],
  ['pdf', 'markdown-to-pdf', 'Markdown to PDF', 'Make a document from formatted Markdown.'],
  ['pdf', 'csv-to-pdf', 'CSV to PDF', 'Lay out tabular data on PDF pages.'],
  ['pdf', 'pdf-to-csv', 'PDF to CSV', 'Extract tables as CSV data.'],
  ['pdf', 'pdf-to-html', 'PDF to HTML', 'Export document content as HTML.'],
  ['pdf', 'pdf-to-epub', 'PDF to EPUB', 'Prepare documents for ebook readers.'],
  ['pdf', 'epub-to-pdf', 'EPUB to PDF', 'Convert an ebook into PDF pages.'],
  ['pdf', 'pdf-to-tiff', 'PDF to TIFF', 'Export pages as TIFF images.'],
  ['pdf', 'extract-pdf-images', 'Extract PDF images', 'Save the images embedded in a document.'],
  ['pdf', 'extract-pdf-attachments', 'Extract attachments', 'Save files embedded in a PDF.'],
  ['pdf', 'pdf-size-analyzer', 'PDF size analyzer', 'Inspect what contributes to document size.'],
  ['pdf', 'redact-pdf', 'Secure redact PDF', 'Permanently remove sensitive document content.'],
  [
    'pdf',
    'redaction-checker',
    'Redaction checker',
    'Check for recoverable content beneath covered areas.',
  ],
  ['pdf', 'decrypt-pdf', 'Remove PDF password', 'Unlock a document with its password.'],
  ['pdf', 'remove-pdf-metadata', 'Remove PDF metadata', 'Remove hidden document metadata.'],
  [
    'pdf',
    'pdf-privacy-scanner',
    'PDF privacy scanner',
    'Inspect hidden information before sharing.',
  ],
  ['images', 'heic-to-jpg', 'HEIC to JPG', 'Convert phone photos into JPEG images.'],
  ['images', 'tiff-to-png', 'TIFF to PNG', 'Convert TIFF pages into PNG images.'],
  ['images', 'gif-maker', 'GIF maker', 'Combine frames into an animated GIF.'],
  ['images', 'image-ocr', 'Image to text', 'Recognize text in an image.'],
  ['images', 'image-vectorizer', 'Image to SVG', 'Trace a bitmap into vector shapes.'],
  ['text', 'spell-checker', 'Spell checker', 'Review spelling locally.'],
  ['text', 'text-to-speech', 'Text to speech', 'Listen to text using an offline voice.'],
  ['developer', 'yaml-to-json', 'YAML to JSON', 'Convert YAML documents into JSON.'],
  ['developer', 'json-to-yaml', 'JSON to YAML', 'Convert JSON documents into YAML.'],
  ['developer', 'sql-formatter', 'SQL formatter', 'Format queries for easier reading.'],
  ['data', 'csv-column-picker', 'CSV column picker', 'Keep and reorder selected columns.'],
  ['data', 'csv-merge', 'Merge CSV files', 'Combine tables with matching columns.'],
  ['files', 'file-renamer', 'Batch rename files', 'Preview and download a renamed batch.'],
  [
    'files',
    'duplicate-file-finder',
    'Find duplicate files',
    'Compare local files by their contents.',
  ],
  ['design', 'font-pairing', 'Font pairing', 'Preview combinations of local typefaces.'],
  ['utilities', 'qr-code-generator', 'QR code generator', 'Create a QR code from text.'],
  ['utilities', 'barcode-generator', 'Barcode generator', 'Create printable barcodes.'],
  ['business', 'gst-invoice', 'GST invoice', 'Prepare invoices with itemized tax calculations.'],
  ['business', 'receipt-generator', 'Receipt maker', 'Create a printable payment receipt.'],
  ['business', 'pos-billing', 'POS billing', 'Build a bill from a local product list.'],
  [
    'security',
    'file-integrity-checker',
    'File integrity checker',
    'Compare a file with an expected checksum.',
  ],
  ['security', 'password-strength', 'Password strength', 'Estimate password strength locally.'],
  ['media', 'audio-trimmer', 'Trim audio', 'Keep a selected section of an audio file.'],
  ['media', 'video-trimmer', 'Trim video', 'Keep a selected section of a video file.'],
  ['media', 'audio-converter', 'Convert audio', 'Convert audio between supported formats.'],
  ['social', 'social-preview', 'Social preview', 'Preview how a post image will be cropped.'],
  ['social', 'social-image-kit', 'Social image kit', 'Prepare an image in several platform sizes.'],
];

export function plannedTools(existing: ToolDefinition[]): ToolDefinition[] {
  const ids = new Set(existing.map((tool) => tool.id));
  const referenceAliases: Record<string, string> = aliases;
  const candidates: [string, string, string, string][] = [
    ...backlog,
    ...reference.map((tool): [string, string, string, string] => [
      tool.category,
      referenceAliases[tool.slug] ?? tool.slug,
      decodeHTML(tool.title),
      `${decodeHTML(tool.title)}. This capability is not available yet.`,
    ]),
  ];
  return candidates
    .filter(([, id]) => {
      if (ids.has(id)) return false;
      ids.add(id);
      return true;
    })
    .map(([category, id, title, description]) => ({
      id,
      category,
      title,
      route: `/${category}/${id}/`,
      priority: 'P2',
      status: 'planned',
      inputMime: ['application/octet-stream'],
      outputMime: ['application/octet-stream'],
      engineId: 'unassigned',
      requiresNetwork: false,
      offlineAfterInstall: false,
      fidelity: 'not-applicable',
      indexable: false,
      safetyNotes: ['Unavailable. No files are accepted or processed.'],
      limitations: ['Coming soon. Support and offline behavior have not been verified.'],
      seo: { title: `${title} | Kitolune`, description, canonicalPath: `/${category}/${id}/` },
    }));
}
